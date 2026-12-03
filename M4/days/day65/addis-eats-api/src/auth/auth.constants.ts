export const JWT_ISSUER = 'addis-eats';

// State what you accept; never let the token's own header decide how it is checked
// (the "alg: none" family of attacks).
export const JWT_ALGORITHMS = ['HS256'] as ['HS256'];

export const DEFAULT_ACCESS_TTL_SECONDS = 15 * 60;          // 15 minutes
export const DEFAULT_REFRESH_TTL_SECONDS = 7 * 24 * 60 * 60; // 7 days

// Registered claim "sub" is a STRING in RFC 7519, so the numeric user id travels as text.
// (Some verifiers in other languages reject a numeric sub.)
export interface AccessTokenPayload {
  sub: string;
  email: string;
  roles: string[];
  restaurantId?: number; // restaurant role only: an id, not private
  type: 'access';
}

// Carries an id and nothing else: it only proves "you may have a new pair".
// jti makes every refresh token unique, so two refreshes in the same second still differ.
export interface RefreshTokenPayload {
  sub: string;
  type: 'refresh';
  jti: string;
}
