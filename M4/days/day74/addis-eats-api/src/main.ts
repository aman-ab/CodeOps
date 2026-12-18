import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import express from 'express';
import { VersioningType } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';
import { AppModule } from './app.module';
import { EdgeValidationPipe } from './common/pipes/edge-validation.pipe';
import { buildOpenApiDocument, mountSwagger } from './docs/swagger.setup';

async function bootstrap(): Promise<void> {
  // Hold Nest's own start-up messages until pino is ready, so even those are JSON.
  const app = await NestFactory.create(AppModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));

  app.setGlobalPrefix('api');
  app.enableVersioning({ type: VersioningType.URI, defaultVersion: '1' });
  app.useGlobalPipes(new EdgeValidationPipe());          // Day 58: stage 4
  // The exception filter is registered with APP_FILTER in AppModule (it needs a logger injected).
  const config = app.get(ConfigService);
  const webOrigin = config.get<string>('WEB_ORIGIN') ?? 'http://localhost:3000';
  // Never reflect arbitrary Origin headers. Browsers from any other origin receive no CORS grant.
  app.enableCors({ origin: webOrigin, credentials: true });
  app.enableShutdownHooks(); // Day 68: let BullMQ stop accepting jobs and finish in-flight work.
  // Day 64: restaurant and dish images are public menu assets. Only generated keys live here.
  app.use('/live', express.static(resolve('./starter/public'), { index: false, etag: true }));
  app.use('/static', express.static(resolve(process.env.UPLOAD_DIR ?? './uploads'), {
    dotfiles: 'deny', index: false, maxAge: '7d', immutable: true,
  }));

  const document = buildOpenApiDocument(app);

  // npm run docs:export  ->  writes openapi.json and exits (commit the file).
  if (process.env.EXPORT_OPENAPI) {
    writeFileSync('openapi.json', JSON.stringify(document, null, 2));
    await app.close();
    return;
  }

  // /docs lists every endpoint, field and validation rule: a map for anyone probing the API.
  if (process.env.NODE_ENV !== 'production') mountSwagger(app, document);

  await app.listen(process.env.PORT ?? 3000);
}
void bootstrap();
