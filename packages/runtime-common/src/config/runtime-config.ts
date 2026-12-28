import { IsIn, IsTimeZone } from 'class-validator';

export const RUNTIME_ENVIRONMENTS = ['development', 'test', 'production'] as const;
export type RuntimeEnvironment = (typeof RUNTIME_ENVIRONMENTS)[number];

export const LOG_LEVELS = ['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'] as const;
export type LogLevel = (typeof LOG_LEVELS)[number];

/**
 * Environment variables every process needs (APIs and worker). Each process extends it
 * with its own; adapters declare theirs in separate schemas (ADR-019).
 */
export class RuntimeConfig {
  @IsIn(RUNTIME_ENVIRONMENTS)
  NODE_ENV: RuntimeEnvironment = 'development';

  @IsIn(LOG_LEVELS)
  LOG_LEVEL: LogLevel = 'info';

  /** IANA zone of the deployment, for rules about calendar days (RF-11). */
  @IsTimeZone()
  TIME_ZONE: string = 'UTC';
}
