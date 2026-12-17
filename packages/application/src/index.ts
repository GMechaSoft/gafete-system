// Public entry point of @core/application.
//
// The HTTP layer imports only this package, never @core/domain (ADR-009 §5), so the
// domain types it needs (error classes, validation issues and limits) are re-exported here.
export {
  AdministrativeRoles,
  BusinessRuleViolationError,
  CollaboratorErrorCodes,
  CollaboratorLimits,
  ConflictError,
  DomainError,
  DomainValidationError,
  NotFoundError,
  UnauthorizedError,
  ValidationCodes,
  type AdministrativeRole,
  type ValidationIssue,
  type ValidationParams,
  type ValidationParamValue,
} from '@core/domain';

export {
  assertAdministrativePermission,
  type AdministrativeActor,
} from './authorization/administrative-actor.js';
export { CollaboratorAuditEvents } from './collaborator/collaborator-audit-events.js';
export {
  OnboardCollaboratorCommand,
  type OnboardCollaboratorInput,
} from './collaborator/onboard-collaborator/onboard-collaborator.command.js';
export { OnboardCollaboratorHandler } from './collaborator/onboard-collaborator/onboard-collaborator.handler.js';
export type { OnboardedCollaboratorDto } from './collaborator/onboard-collaborator/onboarded-collaborator.dto.js';
export {
  INITIAL_ACCESS_PROVISIONER,
  type InitialAccessProvisioner,
  type InitialAccessResult,
  type IssuedInitialAccess,
} from './initial-access/initial-access-provisioner.js';
export { ForbiddenError, RateLimitExceededError } from './sdk/errors/application-errors.js';
export {
  AUDIT_PUBLISHER,
  type AuditEvent,
  type AuditEventOrigin,
  type AuditPublisher,
} from './sdk/ports/audit-publisher.js';
export { ID_GENERATOR, type IdGenerator } from './sdk/ports/id-generator.js';
export { PASSWORD_HASHER, type PasswordHasher } from './sdk/ports/password-hasher.js';
export { UNIT_OF_WORK, type UnitOfWork } from './sdk/ports/unit-of-work.js';
