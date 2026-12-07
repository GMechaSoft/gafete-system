/** Configuration of verify-web, inlined by Vite at build time from `VITE_*` variables. */
export interface AppConfig {
  /** Base URL of the public API (ADR-009), without a trailing slash. */
  readonly apiUrl: string;
}

/** The variables `readAppConfig` reads, passed explicitly so Vite can inline each one. */
export interface AppEnvironment {
  readonly VITE_API_URL?: string;
}

export class AppConfigError extends Error {
  override readonly name = 'AppConfigError';
}

/**
 * Validates the build-time configuration. The error names the variable and the rule, never
 * the value (RNF-SEG-03).
 */
export function readAppConfig(environment: AppEnvironment): AppConfig {
  const apiUrl = environment.VITE_API_URL?.trim() ?? '';
  if (!isHttpUrl(apiUrl)) {
    throw new AppConfigError('VITE_API_URL must be an absolute http(s) URL');
  }
  return { apiUrl: apiUrl.replace(/\/+$/, '') };
}

function isHttpUrl(candidate: string): boolean {
  if (!URL.canParse(candidate)) return false;
  const { protocol } = new URL(candidate);
  return protocol === 'http:' || protocol === 'https:';
}
