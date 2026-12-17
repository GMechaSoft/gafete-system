import type { PasswordCredential } from '../sdk/credentials/password-credential.js';
import type { Clock } from '../sdk/time/clock.js';
import { ValidationSet } from '../sdk/validation/validation-set.js';
import {
  CollaboratorErrorCodes,
  CollaboratorFormats,
  CollaboratorLimits,
  CollaboratorStatuses,
  type CollaboratorStatus,
} from './collaborator-rules.js';

/** What Human Resources enters to onboard a collaborator (RF-11), before normalization. */
export interface CollaboratorProfile {
  /** Sign-in name for the mobile app, chosen by Human Resources (ADR-021). */
  readonly username: string;
  readonly givenNames: string;
  readonly familyNames: string;
  readonly corporateEmail: string;
  readonly employeeNumber: string;
  readonly jobTitle: string;
}

/** Every field of a stored collaborator, as `reconstitute()` receives them. */
export interface CollaboratorState extends CollaboratorProfile {
  readonly id: string;
  readonly status: CollaboratorStatus;
  readonly credential: PasswordCredential;
  readonly onboardedAt: Date;
}

interface TextRule {
  readonly minLength?: number;
  readonly maxLength: number;
  readonly format?: { readonly pattern: RegExp; readonly name: string };
}

/**
 * A collaborator: the person who carries the badge (RF-11). The aggregate owns the
 * employment status and the password credential of the mobile app sign-in (ADR-002).
 * The photo arrives in its own change.
 */
export class Collaborator {
  readonly #state: CollaboratorState;

  private constructor(state: CollaboratorState) {
    this.#state = state;
  }

  /**
   * Onboards an active collaborator: normalizes the profile, validates every field at once
   * and throws a `DomainValidationError` with all the issues (ADR-006).
   *
   * Uniqueness of the username, e-mail and employee number is not checked here: the
   * repository enforces it when storing (ADR-022).
   */
  static create(
    id: string,
    profile: CollaboratorProfile,
    credential: PasswordCredential,
    clock: Clock,
  ): Collaborator {
    const normalized = normalizeProfile(profile);
    const validation = new ValidationSet(CollaboratorErrorCodes.INVALID_FOR_CREATE).notBlank(
      'id',
      id,
    );
    checkText(validation, 'username', normalized.username, {
      minLength: CollaboratorLimits.USERNAME_MIN_LENGTH,
      maxLength: CollaboratorLimits.USERNAME_MAX_LENGTH,
      format: { pattern: CollaboratorFormats.USERNAME, name: 'USERNAME' },
    });
    checkText(validation, 'givenNames', normalized.givenNames, {
      maxLength: CollaboratorLimits.NAMES_MAX_LENGTH,
    });
    checkText(validation, 'familyNames', normalized.familyNames, {
      maxLength: CollaboratorLimits.NAMES_MAX_LENGTH,
    });
    checkText(validation, 'corporateEmail', normalized.corporateEmail, {
      maxLength: CollaboratorLimits.CORPORATE_EMAIL_MAX_LENGTH,
      format: { pattern: CollaboratorFormats.CORPORATE_EMAIL, name: 'EMAIL' },
    });
    checkText(validation, 'employeeNumber', normalized.employeeNumber, {
      maxLength: CollaboratorLimits.EMPLOYEE_NUMBER_MAX_LENGTH,
      format: { pattern: CollaboratorFormats.EMPLOYEE_NUMBER, name: 'EMPLOYEE_NUMBER' },
    });
    checkText(validation, 'jobTitle', normalized.jobTitle, {
      maxLength: CollaboratorLimits.JOB_TITLE_MAX_LENGTH,
    });
    validation.throwIfInvalid();

    return new Collaborator({
      id,
      ...normalized,
      status: CollaboratorStatuses.ACTIVE,
      credential,
      onboardedAt: clock.now(),
    });
  }

  /** Rebuilds a stored collaborator without validating it; for persistence mappers only (ADR-007). */
  static reconstitute(state: CollaboratorState): Collaborator {
    return new Collaborator({ ...state });
  }

  get id(): string {
    return this.#state.id;
  }

  get username(): string {
    return this.#state.username;
  }

  get givenNames(): string {
    return this.#state.givenNames;
  }

  get familyNames(): string {
    return this.#state.familyNames;
  }

  get corporateEmail(): string {
    return this.#state.corporateEmail;
  }

  get employeeNumber(): string {
    return this.#state.employeeNumber;
  }

  get jobTitle(): string {
    return this.#state.jobTitle;
  }

  get status(): CollaboratorStatus {
    return this.#state.status;
  }

  get credential(): PasswordCredential {
    return this.#state.credential;
  }

  get onboardedAt(): Date {
    return this.#state.onboardedAt;
  }
}

/**
 * Canonical form of the profile. Identifiers compare case-insensitively because they are
 * stored in one case: the username and the e-mail in lower case, the employee number in
 * upper case. Free text is trimmed and keeps single spaces.
 */
function normalizeProfile(profile: CollaboratorProfile): CollaboratorProfile {
  return {
    username: normalizeText(profile.username).toLowerCase(),
    givenNames: normalizeText(profile.givenNames),
    familyNames: normalizeText(profile.familyNames),
    corporateEmail: normalizeText(profile.corporateEmail).toLowerCase(),
    employeeNumber: normalizeText(profile.employeeNumber).toUpperCase(),
    jobTitle: normalizeText(profile.jobTitle),
  };
}

/** Unicode NFC, trimmed, with every run of whitespace collapsed to one space. */
function normalizeText(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

/** A missing value reports `NOT_BLANK` only; a present one is checked for length and format. */
function checkText(validation: ValidationSet, field: string, value: string, rule: TextRule): void {
  if (value.length === 0) {
    validation.notBlank(field, value);
    return;
  }
  validation.lengthBetween(field, value, rule.minLength ?? 1, rule.maxLength);
  if (rule.format) validation.matches(field, value, rule.format.pattern, rule.format.name);
}
