import { randomUUID } from 'node:crypto';
import { type ArgumentsHost, Catch, type ExceptionFilter, Logger } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import { PROBLEM_JSON_CONTENT_TYPE, type ProblemDetails } from './problem-details.js';
import { resolveProblem, statusTitle } from './resolve-problem.js';

/**
 * The only global exception filter of both APIs (ADR-008). Every error leaves as
 * `application/problem+json`; 500s carry a generic body and the detail goes to the log
 * only, under the same correlation id the client receives.
 */
@Catch()
export class ProblemDetailsExceptionFilter implements ExceptionFilter {
  readonly #logger = new Logger(ProblemDetailsExceptionFilter.name);

  constructor(private readonly adapterHost: HttpAdapterHost) {}

  catch(exception: unknown, host: ArgumentsHost): void {
    const http = host.switchToHttp();
    const request = http.getRequest<unknown>();
    const response = http.getResponse<unknown>();
    const { httpAdapter } = this.adapterHost;

    const resolution = resolveProblem(exception);
    const correlationId = correlationIdOf(request);

    const body: ProblemDetails = {
      type: 'about:blank',
      title: statusTitle(resolution.status),
      status: resolution.status,
      code: resolution.code,
      ...(resolution.errors ? { errors: resolution.errors } : {}),
      correlationId,
    };

    if (resolution.expected) {
      // A client error is expected behaviour, not a failure of ours: no stack trace.
      this.#logger.warn({ correlationId, status: body.status, code: body.code }, 'Client error');
    } else {
      this.#logger.error({ correlationId, err: exception }, 'Unexpected error');
    }

    httpAdapter.setHeader(response, 'Content-Type', PROBLEM_JSON_CONTENT_TYPE);
    if (resolution.retryAfterSeconds !== undefined) {
      httpAdapter.setHeader(response, 'Retry-After', String(resolution.retryAfterSeconds));
    }
    httpAdapter.reply(response, body, resolution.status);
  }
}

/** The request id assigned by the HTTP logger (see `createHttpLoggerOptions`). */
function correlationIdOf(request: unknown): string {
  if (typeof request === 'object' && request !== null && 'id' in request) {
    const { id } = request;
    if (typeof id === 'string' && id.length > 0) return id;
  }
  return randomUUID();
}
