import { randomUUID } from 'node:crypto';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createLoggerOptions, type LoggerSettings } from '@adapters/runtime-common';
import type { Params } from 'nestjs-pino';

export const CORRELATION_ID_HEADER = 'x-request-id';

/**
 * HTTP-specific paths never written to logs (ADR-017 §6): credentials, cookies and CSRF
 * tokens. Passwords, codes and secrets in any object are redacted by `runtime-common`.
 */
export const HTTP_REDACTED_LOG_PATHS: readonly string[] = [
  'req.headers.authorization',
  'req.headers.cookie',
  'req.headers["x-xsrf-token"]',
  'res.headers["set-cookie"]',
];

const SAFE_INCOMING_ID = /^[A-Za-z0-9-]{8,64}$/;
const UNLOGGED_PATHS = new Set(['/health']);

/** `nestjs-pino` parameters shared by both APIs: structured logs with a correlation id. */
export function createHttpLoggerParams(settings: LoggerSettings): Params {
  return {
    pinoHttp: {
      ...createLoggerOptions(settings, HTTP_REDACTED_LOG_PATHS),
      genReqId: assignCorrelationId,
      customProps: (request) => ({ correlationId: request.id }),
      autoLogging: { ignore: (request) => UNLOGGED_PATHS.has(pathOf(request)) },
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
