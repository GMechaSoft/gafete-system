import {
  AdministrativeRoles,
  type AdministrativeRole,
} from '../authorization/administrative-permissions.js';
import {
  AccountIdentifierFormats,
  EMAIL_RULE,
  USERNAME_RULE,
} from '../sdk/credentials/account-identifiers.js';
import { checkChosenPassword } from '../sdk/credentials/chosen-password.js';
import type { PasswordCredential } from '../sdk/credentials/password-credential.js';
import type { Clock } from '../sdk/time/clock.js';
import { checkText, normalizeText } from '../sdk/validation/text-rules.js';
import { ValidationSet } from '../sdk/validation/validation-set.js';
import {
  AdminIdentityErrorCodes,
  AdminUserStatuses,
  type AdminUserStatus,
} from './admin-user-rules.js';
import type { Passkey } from './passkey.js';

/** What identifies an administrative account, before normalization. */
export interface AdminUserProfile {
  readonly username: string;
  readonly email: string;
}

/** Every field of a stored account, as `reconstitute()` receives them. */
export interface AdminUserState extends AdminUserProfile {
  readonly id: string;
  readonly role: AdministrativeRole;
  readonly status: AdminUserStatus;
  readonly credential: PasswordCredential;
  readonly passkeys: readonly Passkey[];
  readonly createdAt: Date;
}

/**
 * An account of the admin web app: Human Resources or Administrator (RF-11). The aggregate
 * owns its password credential and its passkeys, the two sign-in factors (ADR-013).
 */
export class AdminUser {
  #state: AdminUserState;

  private constructor(state: AdminUserState) {
    this.#state = state;
  }

  /**
   * Normalizes and checks what a person enters to create their own account, and throws a
   * `DomainValidationError` with every issue at once (ADR-006). It runs before asking for
   * the passkey, so nobody registers one for data that will be rejected.
   */
  static checkRegistration(
    profile: AdminUserProfile,
    password: string,
    isCommonPassword: (password: string) => boolean,
  ): AdminUserProfile {
    const normalized = normalizeProfile(profile);
    const validation = checkProfile(normalized);
    checkChosenPassword(validation, 'password', password, isCommonPassword);
    validation.throwIfInvalid();
    return normalized;
  }

  /**
   * The Administrator the setup wizard creates (ADR-014): enabled, with the password they
   * chose and a passkey already registered (ADR-013 §2). That it is the first one is decided
   * by `InstallationRepository`, in the same transaction.
   */
  static createFirstAdministrator(
    id: string,
    profile: AdminUserProfile,
    credential: PasswordCredential,
    passkey: Passkey,
    clock: Clock,
  ): AdminUser {
    const normalized = normalizeProfile(profile);
    checkProfile(normalized).notBlank('id', id).throwIfInvalid();
    return new AdminUser({
      id,
      ...normalized,
      role: AdministrativeRoles.ADMINISTRATOR,
      status: AdminUserStatuses.ENABLED,
      credential,
      passkeys: [passkey],
      createdAt: clock.now(),
    });
  }

  /**
   * Checks the password that replaces a generated one (RF-11, ADR-023 §1) and throws a
   * `DomainValidationError` on the `newPassword` field.
   */
  static checkNewPassword(password: string, isCommonPassword: (password: string) => boolean): void {
    const validation = new ValidationSet(AdminIdentityErrorCodes.INVALID_NEW_PASSWORD);
    checkChosenPassword(validation, 'newPassword', password, isCommonPassword);
    validation.throwIfInvalid();
  }

  /** Whether any account could have this normalized username. */
  static isPossibleUsername(username: string): boolean {
    return AccountIdentifierFormats.USERNAME.test(username);
  }

  /** The form usernames are stored and looked up in. */
  static normalizeUsername(username: string): string {
    return normalizeText(username).toLowerCase();
  }

  /** Rebuilds a stored account without validating it; for persistence mappers only (ADR-007). */
  static reconstitute(state: AdminUserState): AdminUser {
    return new AdminUser({ ...state, passkeys: [...state.passkeys] });
  }

  get id(): string {
    return this.#state.id;
  }

  get username(): string {
    return this.#state.username;
  }

  get email(): string {
    return this.#state.email;
  }

  get role(): AdministrativeRole {
    return this.#state.role;
  }

  get status(): AdminUserStatus {
    return this.#state.status;
  }

  get credential(): PasswordCredential {
    return this.#state.credential;
  }

  get passkeys(): readonly Passkey[] {
    return this.#state.passkeys;
  }

  get createdAt(): Date {
    return this.#state.createdAt;
  }

  get isEnabled(): boolean {
    return this.status === AdminUserStatuses.ENABLED;
  }

  /** Enabled and with a password that has not expired (CA-31, CA-45). */
  canSignIn(clock: Clock): boolean {
    return this.isEnabled && !this.credential.hasExpired(clock);
  }

  replaceCredential(credential: PasswordCredential): void {
    this.#state = { ...this.#state, credential };
  }

  /** An account may have several passkeys and sign in with any of them (CA-37). */
  addPasskey(passkey: Passkey): void {
    this.#state = { ...this.#state, passkeys: [...this.passkeys, passkey] };
  }

  /** Keeps the counter of the last signature, which reveals a cloned authenticator. */
  recordPasskeyUse(credentialId: string, signatureCounter: number): void {
    const passkeys = this.passkeys.map((passkey) =>
      passkey.credentialId === credentialId ? { ...passkey, signatureCounter } : passkey,
    );
    this.#state = { ...this.#state, passkeys };
  }
}

/** Lower case, so uniqueness ignores case on any database engine (ADR-022 §2). */
function normalizeProfile({ username, email }: AdminUserProfile): AdminUserProfile {
  return {
    username: AdminUser.normalizeUsername(username),
    email: normalizeText(email).toLowerCase(),
  };
}

function checkProfile({ username, email }: AdminUserProfile): ValidationSet {
  const validation = new ValidationSet(AdminIdentityErrorCodes.INVALID_FOR_CREATE);
  checkText(validation, 'username', username, USERNAME_RULE);
  checkText(validation, 'email', email, EMAIL_RULE);
  return validation;
}
