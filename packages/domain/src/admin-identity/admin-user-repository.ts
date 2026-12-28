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

  /** Whether any Administrator exists, whatever its status. */
  existsAdministrator(): Promise<boolean>;
}

export const ADMIN_USER_REPOSITORY = Symbol('AdminUserRepository');
