import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createRequire } from 'node:module';
import type { Params } from 'nestjs-pino';
import type { LogLevel } from '../config/http-app-config.js';

export const CORRELATION_ID_HEADER = 'x-request-id';

/**
 * Paths never written to logs (ADR-017): credentials, cookies, CSRF tokens, verification
 * codes and secrets, wherever they appear in a logged object.
 */
export const REDACTED_LOG_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-xsrf-token"]',
  'res.headers["set-cookie"]',
  '*.password',
  '*.newPassword',
  '*.currentPassword',
  '*.code',
  '*.secret',
  '*.token',
];

const SAFE_INCOMING_ID = /^[A-Za-z0-9-]{8,64}$/;
const UNLOGGED_PATHS = new Set(['/health']);

export interface HttpLoggerOptions {
  readonly level: LogLevel;
  /** Human-readable output for local development; JSON otherwise. */
  readonly pretty: boolean;
}

/** `nestjs-pino` parameters shared by both APIs: structured logs with a correlation id. */
export function createHttpLoggerParams({ level, pretty }: HttpLoggerOptions): Params {
  return {
    pinoHttp: {
      level,
      redact: { paths: [...REDACTED_LOG_PATHS], censor: '[REDACTED]' },
      genReqId: assignCorrelationId,
      customProps: (request) => ({ correlationId: request.id }),
      autoLogging: { ignore: (request) => UNLOGGED_PATHS.has(pathOf(request)) },
      ...(pretty
        ? { transport: { target: createRequire(import.meta.url).resolve('pino-pretty') } }
        : {}),
    },
  };
}

/**
 * Reuses a well-formed incoming `X-Request-Id` (e.g. from the nginx proxy) or creates one,
 * and echoes it in the response so clients can quote it to support.
 */
export function assignCorrelationId(request: IncomingMessage, response: ServerResponse): string {
  const incoming = request.headers[CORRELATION_ID_HEADER];
  const id =
    typeof incoming === 'string' && SAFE_INCOMING_ID.test(incoming) ? incoming : randomUUID();
  response.setHeader(CORRELATION_ID_HEADER, id);
  return id;
}

function pathOf(request: IncomingMessage): string {
  return (request.url ?? '').split('?')[0] ?? '';
}
