// Runs once at start-up (ConfigModule validate). A JWT secret that is missing, short or shared
// stops the application from booting: far better than booting with a forgeable one.
// It reports NAMES and rules only, never a value.
export function validateEnv(config: Record<string, unknown>): Record<string, unknown> {
  const problems: string[] = [];

  for (const name of ['JWT_ACCESS_SECRET', 'JWT_REFRESH_SECRET']) {
    const value = config[name];
    if (typeof value !== 'string' || value.length < 32) {
      problems.push(`${name} must be set to a random value of at least 32 characters`);
    }
  }
  if (
    typeof config.JWT_ACCESS_SECRET === 'string' &&
    config.JWT_ACCESS_SECRET === config.JWT_REFRESH_SECRET
  ) {
    problems.push('JWT_ACCESS_SECRET and JWT_REFRESH_SECRET must be DIFFERENT values');
  }

  for (const name of ['JWT_ACCESS_TTL_SECONDS', 'JWT_REFRESH_TTL_SECONDS']) {
    const value = config[name];
    if (value !== undefined && !/^[1-9][0-9]*$/.test(String(value))) {
      problems.push(`${name} must be a positive whole number of seconds`);
    }
  }
if (
  config.NODE_ENV === 'production' &&
  config.ENABLE_DEBUG_ROUTES === 'true'
) {
  problems.push('ENABLE_DEBUG_ROUTES must not be true in production');
}
  if (problems.length > 0) {
    throw new Error(
      `Invalid environment:\n - ${problems.join('\n - ')}\n` +
        `Generate a secret with: node -e "console.log(require('crypto').randomBytes(48).toString('base64url'))"`,
    );
  }
  return config;
}
