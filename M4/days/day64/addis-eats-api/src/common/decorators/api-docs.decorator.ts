import { applyDecorators } from '@nestjs/common';
import { ApiBearerAuth, ApiQuery, ApiResponse } from '@nestjs/swagger';
import { ErrorResponseDto } from '../dto/error-response.dto';

// One line per documented failure: "when does this happen?" is what a client needs
// before writing its error handler. The generator cannot know it.
export const ApiError = (status: number, description: string) =>
  applyDecorators(ApiResponse({ status, description, type: ErrorResponseDto }));

// ?area= is bound with ParseAreaPipe, not a DTO field, so Swagger cannot see it on its own.
export const ApiAreaQuery = () =>
  ApiQuery({
    name: 'area',
    required: false,
    type: String,
    description: 'Delivery area: Bole, Kazanchis, Piassa or Megenagna. Any letter case. Several allowed, comma separated.',
    example: 'Bole,Piassa',
  });

// For every endpoint that needs a token: the Authorize padlock, and the 401 a client must handle.
export const ApiAuthRequired = () =>
  applyDecorators(
    ApiBearerAuth('bearer'),
    ApiError(401, 'No access token, or it is expired, altered or not an access token. Log in again, or call POST /auth/refresh'),
  );
