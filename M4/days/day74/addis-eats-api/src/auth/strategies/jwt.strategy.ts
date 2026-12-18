import { Injectable, UnauthorizedException } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { PassportStrategy } from '@nestjs/passport';
import { ExtractJwt, Strategy } from 'passport-jwt';
import { AuthUser, isRole } from '../../common/auth/roles';
import { AccessTokenPayload, JWT_ALGORITHMS, JWT_ISSUER } from '../auth.constants';

@Injectable()
export class JwtStrategy extends PassportStrategy(Strategy, 'jwt') {
  constructor(config: ConfigService) {
    super({
      jwtFromRequest: ExtractJwt.fromAuthHeaderAsBearerToken(),
      secretOrKey: config.getOrThrow<string>('JWT_ACCESS_SECRET'), // no default, ever
      algorithms: JWT_ALGORITHMS, // never trust the header
      issuer: JWT_ISSUER,
      ignoreExpiration: false,
    });
  }

  // Runs ONLY after the signature, the issuer and the expiry have passed.
  // What it returns becomes req.user: the single line that connects Day 59's RolesGuard to real users.
  validate(payload: AccessTokenPayload): AuthUser {
    const id = Number(payload.sub);
    // A refresh token (different secret, but be explicit) must never work as an access token.
    if (payload.type !== 'access' || !Number.isInteger(id)) {
      throw new UnauthorizedException('A valid access token is required');
    }
    return {
      id,
      email: payload.email,
      roles: payload.roles.filter(isRole),
      ...(typeof payload.restaurantId === 'number' ? { restaurantId: payload.restaurantId } : {}),
    };
  }
}
