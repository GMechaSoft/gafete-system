import {
  AccountIdentifierFormats,
  AccountIdentifierLimits,
} from '../sdk/credentials/account-identifiers.js';

/**
 * Limits of the collaborator's data (ADR-021). The edge DTOs reuse them through the
 * application's re-export (ADR-006, ADR-009 §5). Lengths count Unicode code points, like
 * PostgreSQL's `varchar(n)`.
 */
export const CollaboratorLimits = {
  USERNAME_MIN_LENGTH: AccountIdentifierLimits.USERNAME_MIN_LENGTH,
  USERNAME_MAX_LENGTH: AccountIdentifierLimits.USERNAME_MAX_LENGTH,
  NAMES_MAX_LENGTH: 100,
  CORPORATE_EMAIL_MAX_LENGTH: AccountIdentifierLimits.EMAIL_MAX_LENGTH,
  EMPLOYEE_NUMBER_MAX_LENGTH: 32,
  JOB_TITLE_MAX_LENGTH: 100,
} as const;

/**
 * Formats checked after normalization: the username and the e-mail in lower case, the
 * employee number in upper case. None of the patterns can backtrack.
 */
export const CollaboratorFormats = {
  USERNAME: AccountIdentifierFormats.USERNAME,
  /** Upper-case ASCII letters and digits, optionally joined by single hyphens. */
  EMPLOYEE_NUMBER: /^[A-Z0-9]+(?:-[A-Z0-9]+)*$/,
  CORPORATE_EMAIL: AccountIdentifierFormats.EMAIL,
} as const;

/** Error codes of the collaborator aggregate, stable for clients (ADR-008). */
export const CollaboratorErrorCodes = {
  INVALID_FOR_CREATE: 'COLLABORATOR_INVALID_FOR_CREATE',
  USERNAME_TAKEN: 'COLLABORATOR_USERNAME_TAKEN',
  CORPORATE_EMAIL_TAKEN: 'COLLABORATOR_CORPORATE_EMAIL_TAKEN',
  EMPLOYEE_NUMBER_TAKEN: 'COLLABORATOR_EMPLOYEE_NUMBER_TAKEN',
} as const;

/** Employment status (RF-07): only an active collaborator gets codes and passes verification. */
export const CollaboratorStatuses = {
  ACTIVE: 'ACTIVE',
  SUSPENDED: 'SUSPENDED',
  RETIRED: 'RETIRED',
} as const;

export type CollaboratorStatus = (typeof CollaboratorStatuses)[keyof typeof CollaboratorStatuses];
