import { ConfigService } from '@nestjs/config';
import type { Params } from 'nestjs-pino';
import { assignRequestId } from '../request-id';
import { requestContext } from '../request-context';

// ONE list, applied to every line from every file. Forty call sites cannot be trusted
// to remember; the one written in a hurry is always the one that forgets.
export const REDACT_PATHS = [
  'req.headers.authorization',
  'req.headers["x-api-key"]',
  '*.headers.authorization',
  'req.headers.cookie',
  '*.headers.cookie',
  '*.cookie',
  '*.headers["x-api-key"]',
  'req.body.password',
  '*.body.password',
  'phone',
  '*.phone',
  '*.*.phone',
  'email',
  '*.email',
  '*.*.email',
  // Day 61: a token in a log is a working credential for whoever reads it
  'password',
  '*.password',
  '*.*.password',
  'accessToken',
  '*.accessToken',
  'refreshToken',
  '*.refreshToken',
  '*.*.refreshToken',
  'passwordHash',
  '*.passwordHash',
  'refreshHash',
  '*.refreshHash',
];

export function buildLoggerParams(config: ConfigService): Params {
  return {
    pinoHttp: {
      // The level is a runtime setting, not a code change: production info, staging debug.
      level: config.get<string>('LOG_LEVEL') ?? 'info',

      // The same id as yesterday's header, whichever middleware runs first.
      genReqId: (req, res) => assignRequestId(req, res),

      // Stamp EVERY line (service, interceptor, filter) with the same top-level reqId.
      mixin: () => {
        const requestId = requestContext.requestId();
        return requestId ? { reqId: requestId } : {};
      },

      // Our LoggingInterceptor writes the structured arrival and outcome records, with the handler name.
      // pino-http auto-logging is disabled to avoid duplicate, differently shaped records.
      autoLogging: false,
      // The per-request child logger carries only the id, never the whole request (headers!).
      quietReqLogger: true,

      redact: { paths: REDACT_PATHS, censor: '[redacted]' },

      // Pretty on a laptop, JSON everywhere else. The JSON path is the DEFAULT.
      transport:
        config.get<string>('NODE_ENV') === 'development'
          ? { target: 'pino-pretty', options: { singleLine: true } }
          : undefined,
    },
  };
}
