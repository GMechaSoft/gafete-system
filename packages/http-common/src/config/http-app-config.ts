import { Transform } from 'class-transformer';
import { IsIn, IsInt, IsUrl, Max, Min } from 'class-validator';

export const RUNTIME_ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type RuntimeEnvironment = (typeof RUNTIME_ENVIRONMENTS)[number];

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

/**
 * Environment variables every HTTP process needs. Each API extends it with its own.
 * Defaults apply only when the variable is absent.
 */
export class HttpAppConfig {
  @IsIn(RUNTIME_ENVIRONMENTS)
  NODE_ENV: RuntimeEnvironment = 'development';

  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT!: number;

  @IsIn(LOG_LEVELS)
  LOG_LEVEL: LogLevel = 'info';

  /**
   * Comma-separated browser origins allowed by CORS. Empty disables CORS: native apps
   * and same-origin web apps (behind the nginx proxy) do not need it.
   */
  @Transform(({ value }: { value: unknown }) => parseList(value))
  @IsUrl(
    { require_tld: false, require_protocol: true, protocols: ['http', 'https'] },
    { each: true },
  )
  CORS_ALLOWED_ORIGINS: string[] = [];
}

function parseList(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}
