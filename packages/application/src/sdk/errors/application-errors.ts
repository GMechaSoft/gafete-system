import { DomainError } from '@core/domain';

/** The caller is authenticated but lacks the permission the use case requires (HTTP 403). */
export class ForbiddenError extends DomainError {
  constructor(code = 'FORBIDDEN', message = 'Operation not allowed.', options?: ErrorOptions) {
    super(code, message, options);
  }
}

/** The caller exceeded a rate limit (HTTP 429 with `Retry-After`). */
export class RateLimitExceededError extends DomainError {
  /** Whole seconds to wait before retrying; always at least 1. */
  readonly retryAfterSeconds: number;

  constructor(retryAfterMs: number, code = 'RATE_LIMIT_EXCEEDED', options?: ErrorOptions) {
    super(code, 'Rate limit exceeded.', options);
    this.retryAfterSeconds = Number.isFinite(retryAfterMs)
      ? Math.max(1, Math.ceil(retryAfterMs / 1000))
      : 1;
  }
}
