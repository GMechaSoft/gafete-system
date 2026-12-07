/** Configuration of the mobile app, inlined by Expo at build time from `EXPO_PUBLIC_*`. */
export interface AppConfig {
  /** Base URL of the public API (ADR-009), without a trailing slash. */
  readonly apiUrl: string;
}

/**
 * The variables `readAppConfig` reads. Expo inlines `process.env.EXPO_PUBLIC_*` only when
 * each one is read by name, so the caller passes them explicitly.
 */
export interface AppEnvironment {
  readonly EXPO_PUBLIC_API_URL?: string;
}

export class AppConfigError extends Error {
  override readonly name = 'AppConfigError';
}

/**
 * Validates the build-time configuration. The error names the variable and the rule, never
 * the value (RNF-SEG-03).
 */
export function readAppConfig(environment: AppEnvironment): AppConfig {
  const apiUrl = environment.EXPO_PUBLIC_API_URL?.trim() ?? '';
  if (!isHttpUrl(apiUrl)) {
    throw new AppConfigError('EXPO_PUBLIC_API_URL must be an absolute http(s) URL');
  }
  return { apiUrl: apiUrl.replace(/\/+$/, '') };
}

function isHttpUrl(candidate: string): boolean {
  if (!URL.canParse(candidate)) return false;
  const { protocol } = new URL(candidate);
  return protocol === 'http:' || protocol === 'https:';
}
