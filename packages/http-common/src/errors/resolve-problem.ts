import { STATUS_CODES } from 'node:http';
import {
  BusinessRuleViolationError,
  ConflictError,
  DomainValidationError,
  ForbiddenError,
  NotFoundError,
  RateLimitExceededError,
  UnauthorizedError,
  type ValidationIssue,
} from '@core/application';
import { HttpException } from '@nestjs/common';
import { RequestValidationError } from './request-validation-error.js';

/** How an exception is answered over HTTP. Pure data, so the mapping is testable alone. */
export interface ProblemResolution {
  readonly status: number;
  readonly code: string;
  readonly errors?: readonly ValidationIssue[];
  readonly retryAfterSeconds?: number;
  /** True for client errors (logged as warnings); false for failures of ours. */
  readonly expected: boolean;
}

const INTERNAL_ERROR: ProblemResolution = { status: 500, code: 'INTERNAL_ERROR', expected: false };

/**
 * Single translation of errors into HTTP (ADR-008), port of finance-app's
 * `ExceptionMiddleware`. A `DomainError` subclass missing here answers 500 on purpose:
 * adding an error type requires updating this table and its test.
 */
export function resolveProblem(exception: unknown): ProblemResolution {
  if (exception instanceof RequestValidationError || exception instanceof DomainValidationError) {
    return { status: 400, code: exception.code, errors: exception.issues, expected: true };
  }
  if (exception instanceof RateLimitExceededError) {
    return {
      status: 429,
      code: exception.code,
      retryAfterSeconds: exception.retryAfterSeconds,
      expected: true,
    };
  }

  const domainStatus = domainErrorStatus(exception);
  if (domainStatus !== undefined && hasCode(exception)) {
    return { status: domainStatus, code: exception.code, expected: true };
  }

  const clientStatus = frameworkClientErrorStatus(exception);
  if (clientStatus !== undefined) {
    return { status: clientStatus, code: statusCode(clientStatus), expected: true };
  }

  return INTERNAL_ERROR;
}

/** Human-readable title for a status, as RFC 9457 asks when `type` is `about:blank`. */
export function statusTitle(status: number): string {
  return STATUS_CODES[status] ?? 'Error';
}

function domainErrorStatus(exception: unknown): number | undefined {
  if (exception instanceof BusinessRuleViolationError) return 422;
  if (exception instanceof NotFoundError) return 404;
  if (exception instanceof ConflictError) return 409;
  if (exception instanceof UnauthorizedError) return 401;
  if (exception instanceof ForbiddenError) return 403;
  return undefined;
}

/**
 * 4xx raised by the framework or its middleware: unknown routes (`NotFoundException`),
 * malformed JSON or oversized bodies (http-errors with `expose: true`). 5xx are never
 * trusted: they become a generic 500.
 */
function frameworkClientErrorStatus(exception: unknown): number | undefined {
  const status =
    exception instanceof HttpException
      ? exception.getStatus()
      : isExposedHttpError(exception)
        ? exception.status
        : undefined;
  return status !== undefined && status >= 400 && status < 500 ? status : undefined;
}

function isExposedHttpError(value: unknown): value is { status: number; expose: true } {
  return (
    typeof value === 'object' &&
    value !== null &&
    'status' in value &&
    typeof value.status === 'number' &&
    'expose' in value &&
    value.expose === true
  );
}

function hasCode(value: unknown): value is { code: string } {
  return (
    typeof value === 'object' && value !== null && 'code' in value && typeof value.code === 'string'
  );
}

function statusCode(status: number): string {
  return statusTitle(status)
    .replace(/[^A-Za-z0-9]+/g, '_')
    .replace(/^_|_$/g, '')
    .toUpperCase();
}
