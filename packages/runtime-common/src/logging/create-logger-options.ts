import { createRequire } from 'node:module';
import type { LoggerOptions } from 'pino';
import type { LogLevel, RuntimeConfig } from '../config/runtime-config.js';

/**
 * Fields never written to logs, wherever they appear in a logged object (ADR-017 §6):
 * passwords, verification codes, secrets and tokens.
 */
export const REDACTED_LOG_PATHS: readonly string[] = [
  '*.password',
  '*.newPassword',
  '*.currentPassword',
  '*.code',
  '*.serverCode',
  '*.secret',
  '*.token',
];

export interface LoggerSettings {
  readonly level: LogLevel;
  /** Human-readable output for local development; JSON otherwise. */
  readonly pretty: boolean;
}

/** Logger settings of a process: pretty output only in development. */
export function loggerSettingsOf(config: RuntimeConfig): LoggerSettings {
  return { level: config.LOG_LEVEL, pretty: config.NODE_ENV === 'development' };
}

/**
 * pino options shared by every process: level, redaction and, in development, the
 * pino-pretty transport. Callers add the paths specific to their transport.
 */
export function createLoggerOptions(
  { level, pretty }: LoggerSettings,
  extraRedactedPaths: readonly string[] = [],
): LoggerOptions {
  return {
    level,
    redact: { paths: [...extraRedactedPaths, ...REDACTED_LOG_PATHS], censor: '[REDACTED]' },
    ...(pretty
      ? { transport: { target: createRequire(import.meta.url).resolve('pino-pretty') } }
      : {}),
  };
}
