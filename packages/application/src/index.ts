// Public entry point of @core/application.
//
// The HTTP layer imports only this package, never @core/domain (ADR-009 §5), so the
// domain types it needs (error classes, validation issues and limits) are re-exported here.
export {
  AccountIdentifierLimits,
  AdminIdentityErrorCodes,
  AdministrativeRoles,
  BusinessRuleViolationError,
  ChosenPasswordLimits,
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
  AdminIdentityAuditEvents,
  AdminIdentityAuditSources,
} from './admin-identity/admin-identity-audit-events.js';
export { SetupErrorCodes } from './admin-identity/admin-identity-errors.js';
export {
  PASSKEY_CHALLENGE_STORE,
  type PasskeyChallengeStore,
  type PendingPasskeyRegistration,
} from './admin-identity/ports/passkey-challenge-store.js';
export {
  PASSKEY_VERIFIER,
  type PasskeyRegistrationRequest,
  type PasskeyRegistrationUser,
  type PasskeyVerifier,
  type RegisteredPasskey,
  type WebAuthnJson,
} from './admin-identity/ports/passkey-verifier.js';
export {
  SERVER_CODE_VERIFIER,
  type ServerCodeVerifier,
} from './admin-identity/ports/server-code-verifier.js';
export {
  CompleteFirstAdministratorSetupCommand,
  type FirstAdministratorDto,
  type PasskeyAnswer,
} from './admin-identity/setup/complete-first-administrator-setup.command.js';
export { CompleteFirstAdministratorSetupHandler } from './admin-identity/setup/complete-first-administrator-setup.handler.js';
export type { FirstAdministratorInput } from './admin-identity/setup/first-administrator-input.js';
export { GetSetupStatusHandler } from './admin-identity/setup/get-setup-status.handler.js';
export {
  GetSetupStatusQuery,
  type SetupStatusDto,
} from './admin-identity/setup/get-setup-status.query.js';
export { SetupGate } from './admin-identity/setup/setup-gate.js';
export {
  StartFirstAdministratorSetupCommand,
  type PasskeyRegistrationDto,
} from './admin-identity/setup/start-first-administrator-setup.command.js';
export { StartFirstAdministratorSetupHandler } from './admin-identity/setup/start-first-administrator-setup.handler.js';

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
export {
  COMMON_PASSWORD_CHECKER,
  type CommonPasswordChecker,
} from './sdk/ports/common-password-checker.js';
export { ID_GENERATOR, type IdGenerator } from './sdk/ports/id-generator.js';
export { PASSWORD_HASHER, type PasswordHasher } from './sdk/ports/password-hasher.js';
export { UNIT_OF_WORK, type UnitOfWork } from './sdk/ports/unit-of-work.js';
