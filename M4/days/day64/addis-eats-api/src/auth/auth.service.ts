import {
  ConflictException, Injectable, UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import * as argon2 from 'argon2';
import { randomUUID } from 'node:crypto';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { User } from '../users/user.types';
import { UserDto, toUserDto } from '../users/dto/user.dto';
import { UsersService } from '../users/users.service';
import {
  AccessTokenPayload, DEFAULT_ACCESS_TTL_SECONDS, DEFAULT_REFRESH_TTL_SECONDS,
  JWT_ALGORITHMS, JWT_ISSUER, RefreshTokenPayload,
} from './auth.constants';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenPairDto } from './dto/token-pair.dto';

@Injectable()
export class AuthService {
  // Hashed once, lazily. Used to spend the same time on an unknown email as on a known one.
  private dummyHash: Promise<string> | undefined;

  constructor(
    private readonly users: UsersService,
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
    @InjectPinoLogger(AuthService.name) private readonly logger: PinoLogger,
  ) {}

  async register(dto: RegisterDto): Promise<UserDto> {
    // Valid request, but the CURRENT STATE refuses it -> 409 (Day 57/58). It does tell a caller that
    // an address is registered: that is why registration is rate-limited on Day 63.
    if (await this.users.findByEmail(dto.email)) {
      throw new ConflictException('Email already registered');
    }

    const passwordHash = await argon2.hash(dto.password); // argon2id, salt inside the string
    const user = await this.users.create({ email: dto.email, passwordHash }); // role is ALWAYS customer
    this.logger.info({ userId: user.id }, 'user registered'); // an id, never the email
    return toUserDto(user); // never the user record: it holds the hash
  }

  async login(dto: LoginDto): Promise<TokenPairDto> {
    const user = await this.users.findByEmail(dto.email);

    // ONE check, ONE message for "no such email" and "wrong password". Also ONE cost: an unknown
    // email is verified against a dummy hash, so response TIME does not reveal which emails exist.
    const hash = user?.passwordHash ?? (await this.getDummyHash());
    const ok = await argon2.verify(hash, dto.password);
    if (!user || !ok) {
      this.logger.warn({ reason: 'invalid_credentials' }, 'login failed'); // never the email or password
      throw new UnauthorizedException('Invalid credentials');
    }

    this.logger.info({ userId: user.id }, 'user logged in');
    return this.issueTokens(user);
  }

  // Rotation: every refresh issues a NEW pair, and the old refresh token stops working the moment the
  // new one's hash is stored. Roles are re-read from the user, so a demotion takes effect here.
  async refresh(presented: string): Promise<TokenPairDto> {
    const userId = await this.verifyRefreshToken(presented);
    const user = userId === undefined ? undefined : await this.users.findById(userId);

    const ok = !!user?.refreshHash && (await argon2.verify(user.refreshHash, presented));
    if (!user || !ok) {
      // A genuine signature with a stale hash = a token that was already used (or logged out):
      // the "something is wrong" signal of rotation. Log it, never the token.
      if (user?.refreshHash) this.logger.warn({ userId: user.id }, 'refresh token rejected: already used or replaced');
      throw new UnauthorizedException('Invalid refresh token');
    }
    return this.issueTokens(user);
  }

  // Clear the hash and the refresh token is dead. The ACCESS token still works until it expires
  // (15 minutes by default): that window is the honest price of stateless tokens.
  async logout(userId: number): Promise<void> {
    await this.users.setRefreshHash(userId, null);
    this.logger.info({ userId }, 'user logged out');
  }

  private async issueTokens(user: User): Promise<TokenPairDto> {
    // POSTCARD RULE: who this is and what they may do, nothing else. No hash, no phone.
    const access: AccessTokenPayload = {
      sub: String(user.id), email: user.email, roles: user.roles, type: 'access',
      ...(user.restaurantId !== undefined ? { restaurantId: user.restaurantId } : {}),
    };
    // The refresh token carries an id only: roles in it would be a snapshot that outlives every access token.
    const refresh: RefreshTokenPayload = { sub: String(user.id), type: 'refresh', jti: randomUUID() };

    const [accessToken, refreshToken] = await Promise.all([
      this.jwt.signAsync(access, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        expiresIn: this.ttl('JWT_ACCESS_TTL_SECONDS', DEFAULT_ACCESS_TTL_SECONDS),
      }),
      this.jwt.signAsync(refresh, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'), // a DIFFERENT secret
        expiresIn: this.ttl('JWT_REFRESH_TTL_SECONDS', DEFAULT_REFRESH_TTL_SECONDS),
      }),
    ]);

    // Store a HASH of the refresh token (a leaked table must not hold live credentials).
    await this.users.setRefreshHash(user.id, await argon2.hash(refreshToken));
    return { accessToken, refreshToken };
  }

  // Returns the user id if this is a genuine, unexpired REFRESH token; undefined otherwise.
  private async verifyRefreshToken(token: string): Promise<number | undefined> {
    try {
      const payload = await this.jwt.verifyAsync<RefreshTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_REFRESH_SECRET'),
        algorithms: JWT_ALGORITHMS as never,
        issuer: JWT_ISSUER,
      });
      const id = Number(payload.sub);
      return payload.type === 'refresh' && Number.isInteger(id) ? id : undefined;
    } catch {
      return undefined; // bad signature, expired, malformed: all the same answer to the caller
    }
  }

  private getDummyHash(): Promise<string> {
    this.dummyHash ??= argon2.hash('this-is-not-a-real-password');
    return this.dummyHash;
  }

  private ttl(name: string, fallback: number): number {
    const raw = this.config.get<string | number>(name);
    return raw === undefined ? fallback : Number(raw);
  }
}
