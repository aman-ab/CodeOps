
import { Injectable, NestMiddleware } from '@nestjs/common';
import type { NextFunction, Request, Response } from 'express';

interface LoginAttempt {
  count: number;
  resetAt: number;
}

@Injectable()
export class LoginRateLimitMiddleware implements NestMiddleware {
  private readonly attempts = new Map<string, LoginAttempt>();

  private readonly limit = 5;
  private readonly windowMs = 60_000;

  use(req: Request, res: Response, next: NextFunction): void {
    
    // Only protect the login endpoint.
   const requestPath = req.originalUrl.split('?')[0];

if (
  req.method !== 'POST' ||
  !requestPath.endsWith('/auth/login')
) {
  next();
  return;
}

    const ip = req.ip || req.socket.remoteAddress || 'unknown';
    const now = Date.now();

    let attempt = this.attempts.get(ip);

    if (!attempt || now >= attempt.resetAt) {
      attempt = {
        count: 0,
        resetAt: now + this.windowMs,
      };
    }

    if (attempt.count >= this.limit) {
      const retryAfter = Math.max(
        1,
        Math.ceil((attempt.resetAt - now) / 1000),
      );

      res.setHeader('Retry-After', String(retryAfter));
      res.status(429).json({
        statusCode: 429,
        message: 'Too many login attempts. Please try again later.',
      });
      return;
    }

    attempt.count++;
    this.attempts.set(ip, attempt);

    next();
  }
}
