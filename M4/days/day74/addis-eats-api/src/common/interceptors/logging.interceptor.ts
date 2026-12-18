import { CallHandler, ExecutionContext, HttpException, Injectable, NestInterceptor } from '@nestjs/common';
import type { Request, Response } from 'express';
import { InjectPinoLogger, PinoLogger } from 'nestjs-pino';
import { Observable } from 'rxjs';
import { tap } from 'rxjs/operators';

// Two structured records per HTTP request: arrival and outcome. Never log request bodies,
// headers, query values or response bodies; they can contain credentials and personal data.
@Injectable()
export class LoggingInterceptor implements NestInterceptor {
  constructor(
    @InjectPinoLogger(LoggingInterceptor.name) private readonly logger: PinoLogger,
  ) {}

  intercept(ctx: ExecutionContext, next: CallHandler): Observable<unknown> {
    const http = ctx.switchToHttp();
    const req = http.getRequest<Request & { user?: { id?: number } }>();
    const res = http.getResponse<Response>();
    const started = Date.now();
    const handler = `${ctx.getClass().name}.${ctx.getHandler().name}`;
    const fields = {
      method: req.method,
      path: req.path, // path excludes query values, which may contain personal data
      handler,
      ...(req.user?.id !== undefined ? { userId: req.user.id } : {}),
    };

    this.logger.info(fields, 'request received');

    const record = (outcome: string, statusCode: number): void =>
      this.logger.info(
        { ...fields, outcome, statusCode, durationMs: Date.now() - started },
        'request handled',
      );

    return next.handle().pipe(
      tap({
        next: () => record('ok', res.statusCode),
        error: (error: unknown) => {
          const statusCode = error instanceof HttpException ? error.getStatus() : 500;
          record(error instanceof Error ? error.name : 'Error', statusCode);
        },
      }),
    );
  }
}
