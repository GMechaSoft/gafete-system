import type { AdminUser } from './admin-user.js';

/** Stores administrative accounts with their passkeys (ADR-013 §3). */
export interface AdminUserRepository {
  /**
   * Stores a new account in the current unit of work.
   *
   * @throws {ConflictError} with `AdminIdentityErrorCodes.USERNAME_TAKEN`, `EMAIL_TAKEN` or
   * `PASSKEY_TAKEN` when another account already has that value.
   */
  add(adminUser: AdminUser): Promise<void>;

  /** Usernames are compared normalized, ignoring case. */
  findByUsername(username: string): Promise<AdminUser | null>;

  findById(id: string): Promise<AdminUser | null>;

  /**
   * Reads the account and holds it until the current unit of work ends. Whoever changes what
   * lets an account sign in locks it first, so a sign-in cannot finish with stale data.
   */
  findByIdForUpdate(id: string): Promise<AdminUser | null>;

  /**
   * Stores the changes of an existing account and its passkeys.
   *
   * @throws {ConflictError} with `AdminIdentityErrorCodes.PASSKEY_TAKEN`.
   */
  update(adminUser: AdminUser): Promise<void>;

  /** Whether any Administrator exists, whatever its status. */
  existsAdministrator(): Promise<boolean>;
}

export const ADMIN_USER_REPOSITORY = Symbol('AdminUserRepository');
