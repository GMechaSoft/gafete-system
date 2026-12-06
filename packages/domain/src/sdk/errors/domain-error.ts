/**
 * Base class of every framework-free error raised by the domain (ADR-008).
 *
 * `code` is a stable, machine-readable identifier that clients may translate;
 * `message` is meant for logs only and is never shown to end users as-is.
 */
export abstract class DomainError extends Error {
  protected constructor(
    readonly code: string,
    message: string,
    options?: ErrorOptions,
  ) {
    super(message, options);
    this.name = new.target.name;
  }
}

/** The requested resource does not exist (HTTP 404). */
export class NotFoundError extends DomainError {
  constructor(code = 'NOT_FOUND', message = 'Resource not found.', options?: ErrorOptions) {
    super(code, message, options);
  }
}

/** The operation conflicts with the current state of a resource (HTTP 409). */
export class ConflictError extends DomainError {
  constructor(code = 'CONFLICT', message = 'Resource state conflict.', options?: ErrorOptions) {
    super(code, message, options);
  }
}

/** A business rule forbids the operation (HTTP 422). The code names the rule. */
export class BusinessRuleViolationError extends DomainError {
  // Not useless: it makes the protected base constructor public and the code mandatory.
  // eslint-disable-next-line @typescript-eslint/no-useless-constructor
  constructor(code: string, message: string, options?: ErrorOptions) {
    super(code, message, options);
  }
}

/**
 * The caller could not be authenticated (HTTP 401): wrong credentials, an inactive
 * account or a request without a valid identity. Neither the code nor the message
 * may tell which credential was wrong.
 */
export class UnauthorizedError extends DomainError {
  constructor(code = 'UNAUTHORIZED', message = 'Authentication failed.', options?: ErrorOptions) {
    super(code, message, options);
  }
}
