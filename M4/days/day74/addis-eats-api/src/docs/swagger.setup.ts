import { INestApplication } from '@nestjs/common';
import { DocumentBuilder, OpenAPIObject, SwaggerModule } from '@nestjs/swagger';

// Built ONCE, then used for two things: the /docs page and the exported openapi.json.
export function buildOpenApiDocument(app: INestApplication): OpenAPIObject {
  const config = new DocumentBuilder()
    .setTitle('Addis Eats API')
    // Two sentences naming what surprises every new caller, then the one header worth knowing.
    .setDescription(
      'Food delivery for Addis Ababa. Money is always whole santim (24000 = 240.00 ETB); ' +
        'phone numbers are TeleBirr format (09xxxxxxxx or +2519xxxxxxxx). ' +
        'Every response carries an x-request-id header: quote it when you report a problem. ' +
        'Endpoints with a padlock need an access token: call POST /auth/login, then use Authorize.',
    )
    .setVersion('1.0')
    .addTag('auth', 'Accounts and tokens')
    .addTag('restaurants', 'Kitchens that take orders')
    .addTag('dishes', 'Items on a restaurant menu')
    .addTag('orders', 'Customer orders and their status')
    .addTag('support-messages', 'Customer support intake and staff triage')
    // Makes "Try it out" work on guarded endpoints: log in, paste the accessToken under Authorize once.
    .addBearerAuth(
      { type: 'http', scheme: 'bearer', bearerFormat: 'JWT', description: 'The accessToken from POST /auth/login (not the refresh token).' },
      'bearer',
    )
    .build();

  return SwaggerModule.createDocument(app, config);
}

// /docs (the page) and /docs-json (the raw document). Never mounted in production.
export function mountSwagger(app: INestApplication, document: OpenAPIObject): void {
  SwaggerModule.setup('docs', app, document, {
    swaggerOptions: { persistAuthorization: true }, // the key survives a refresh
  });
}
