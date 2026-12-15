import { ExecutionContext, Injectable, UnauthorizedException } from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { AuthGuard } from '@nestjs/passport';
import { AuthUser } from '../../common/auth/roles';
import { IS_PUBLIC } from '../../common/decorators/public.decorator';

// Registered GLOBALLY (APP_GUARD, before RolesGuard): every route needs a token unless it says @Public().
// 401 = "who are you?" (this guard). 403 = "you may not" (RolesGuard). Two guards, in that order.
@Injectable()
export class JwtAuthGuard extends AuthGuard('jwt') {
  constructor(private readonly reflector: Reflector) {
    super();
  }

 canActivate(ctx: ExecutionContext) {
  // WebSocket authentication is handled by WsAuthService.
  if (ctx.getType() === 'ws') {
    return true;
  }

  const isPublic = this.reflector.getAllAndOverride<boolean>(IS_PUBLIC, [
    ctx.getHandler(),
    ctx.getClass(),
  ]);

  return isPublic ? true : super.canActivate(ctx);
}

  // One message whatever went wrong (missing, expired, altered): the client's action is the same,
  // and "jwt expired" vs "invalid signature" is information for an attacker, not for a customer.
  handleRequest<TUser = AuthUser>(err: unknown, user: TUser | false): TUser {
    if (err || !user) throw new UnauthorizedException('A valid access token is required');
    return user;
  }
}
