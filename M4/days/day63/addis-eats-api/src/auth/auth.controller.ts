import { Body, Controller, Get, HttpCode, HttpStatus, Post } from '@nestjs/common';
import {
  ApiCreatedResponse, ApiNoContentResponse, ApiOkResponse, ApiOperation, ApiTags,
} from '@nestjs/swagger';
import type { AuthUser } from '../common/auth/roles';
import { ApiAuthRequired, ApiError } from '../common/decorators/api-docs.decorator';
import { CurrentUser } from '../common/decorators/current-user.decorator';
import { Public } from '../common/decorators/public.decorator';
import { UserDto } from '../users/dto/user.dto';
import { AuthService } from './auth.service';
import { LoginDto } from './dto/login.dto';
import { RefreshDto } from './dto/refresh.dto';
import { RegisterDto } from './dto/register.dto';
import { TokenPairDto } from './dto/token-pair.dto';
import { SkipThrottle, Throttle } from '@nestjs/throttler';

@ApiTags('auth')
@Controller('auth')
export class AuthController {
  constructor(private readonly auth: AuthService) {}

  @Public() // you cannot have a token yet
  @Throttle({ strict: { ttl: 3_600_000, limit: 3 } })
  @Post('register')
  @ApiOperation({
    summary: 'Create a customer account',
    description: 'The role is always `customer`; a `roles` field in the body is rejected. The password is stored only as an argon2 hash.',
  })
  @ApiCreatedResponse({ type: UserDto, description: 'Created. The body never contains a password or a hash.' })
  @ApiError(400, 'Validation failed: bad email, or a password shorter than 10 characters. `message` lists every problem')
  @ApiError(409, 'That email is already registered')
  register(@Body() dto: RegisterDto): Promise<UserDto> {
    return this.auth.register(dto);
  }

  @Public()
  @Throttle({ strict: { ttl: 900_000, limit: 5 } })
  @Post('login')
  @HttpCode(HttpStatus.OK) // nothing was created: 200, not 201
  @ApiOperation({
    summary: 'Log in with email and password',
    description: 'Returns an access token and a refresh token. This is the only call that takes the password besides register.',
  })
  @ApiOkResponse({ type: TokenPairDto })
  @ApiError(400, 'The body is malformed')
  @ApiError(401, 'Invalid credentials. The SAME answer for an unknown email and a wrong password, on purpose')
  login(@Body() dto: LoginDto): Promise<TokenPairDto> {
    return this.auth.login(dto);
  }

  @Public() // the access token has expired: that is exactly when this is called
  @Post('refresh')
  @HttpCode(HttpStatus.OK)
  @ApiOperation({
    summary: 'Exchange a refresh token for a fresh pair',
    description: 'Rotation: the refresh token you send stops working, and the response holds a new one. Send it only here.',
  })
  @ApiOkResponse({ type: TokenPairDto })
  @ApiError(400, 'The body is malformed')
  @ApiError(401, 'The refresh token is expired, altered, already used, or you have logged out')
  refresh(@Body() dto: RefreshDto): Promise<TokenPairDto> {
    return this.auth.refresh(dto.refreshToken);
  }

  @Get('me')
  @ApiAuthRequired()
  @ApiOperation({
    summary: 'Who am I? The user the access token says you are',
    description: 'Reads the token only (no lookup). Roles are a snapshot from login: they update when you refresh.',
  })
  @ApiOkResponse({ type: UserDto })
  me(@CurrentUser() user: AuthUser): AuthUser {
    return user;
  }

  @Post('logout')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiAuthRequired()
  @ApiOperation({
    summary: 'Log out: kill the refresh token',
    description: 'The refresh token stops working at once. The access token you hold keeps working until it expires (15 minutes by default): say so honestly to your users.',
  })
  @ApiNoContentResponse({ description: 'The refresh token is dead. Empty body.' })
  logout(@CurrentUser() user: AuthUser): Promise<void> {
    return this.auth.logout(user.id);
  }

  @Public()
  @SkipThrottle()
  @Get('health')
  health(): { ok: true } {
    return { ok: true };
  }
}
