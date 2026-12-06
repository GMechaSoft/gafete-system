// Public entry point of @core/application.
//
// The HTTP layer imports only this package, never @core/domain (ADR-009 §5), so the
// domain types it needs (error classes, validation issues and limits) are re-exported here.
export {
  BusinessRuleViolationError,
  ConflictError,
  DomainError,
  DomainValidationError,
  NotFoundError,
  UnauthorizedError,
  ValidationCodes,
  type ValidationIssue,
  type ValidationParams,
  type ValidationParamValue,
} from '@core/domain';

export {
  AUDIT_PUBLISHER,
  type AuditEvent,
  type AuditEventOrigin,
  type AuditPublisher,
} from './audit/ports/audit-publisher.js';
export { ForbiddenError, RateLimitExceededError } from './sdk/errors/application-errors.js';
export { UNIT_OF_WORK, type UnitOfWork } from './sdk/ports/unit-of-work.js';
