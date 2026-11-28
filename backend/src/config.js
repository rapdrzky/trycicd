export const ENVIRONMENTS = ['dev', 'staging', 'production'];

/**
 * Runtime configuration. Read at request time so the same image can be
 * promoted dev -> staging -> production without a rebuild.
 */
export function readConfig(env = process.env) {
  const environment = (env.APP_ENV ?? 'local').trim().toLowerCase();
  if (environment !== 'local' && !ENVIRONMENTS.includes(environment)) {
    throw new Error(`APP_ENV must be one of ${['local', ...ENVIRONMENTS].join(', ')} (got "${env.APP_ENV}")`);
  }
  return {
    environment,
    commit: env.GIT_COMMIT?.trim() || 'unknown',
    version: env.APP_VERSION?.trim() || '0.0.0',
  };
}
