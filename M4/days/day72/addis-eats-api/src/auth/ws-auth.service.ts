import { Injectable } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import type { Socket } from 'socket.io';
import { AuthUser, isRole } from '../common/auth/roles';
import type { AccessTokenPayload } from './auth.constants';

/** Verifies the same access token used by HTTP, from Socket.IO's handshake auth payload. */
@Injectable()
export class WsAuthService {
  constructor(
    private readonly jwt: JwtService,
    private readonly config: ConfigService,
  ) {}

  async fromHandshake(client: Socket): Promise<AuthUser | null> {
    const token = client.handshake.auth?.token;
    if (typeof token !== 'string' || !token) return null;

    try {
      const payload = await this.jwt.verifyAsync<AccessTokenPayload>(token, {
        secret: this.config.getOrThrow<string>('JWT_ACCESS_SECRET'),
        algorithms: ['HS256'],
        issuer: 'addis-eats',
      });
      const id = Number(payload.sub);
      if (payload.type !== 'access' || !Number.isInteger(id)) return null;
      return {
        id,
        email: payload.email,
        roles: Array.isArray(payload.roles) ? payload.roles.filter(isRole) : [],
        ...(typeof payload.restaurantId === 'number' ? { restaurantId: payload.restaurantId } : {}),
      };
    } catch {
      // Expired, forged, malformed and missing credentials all fail closed.
      return null;
    }
  }
}
