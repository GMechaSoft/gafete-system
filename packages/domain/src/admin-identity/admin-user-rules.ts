/** Error codes of the administrative accounts, stable for clients (ADR-008). */
export const AdminIdentityErrorCodes = {
  INVALID_FOR_CREATE: 'ADMIN_USER_INVALID_FOR_CREATE',
  INVALID_NEW_PASSWORD: 'ADMIN_USER_INVALID_NEW_PASSWORD',
  USERNAME_TAKEN: 'ADMIN_USER_USERNAME_TAKEN',
  EMAIL_TAKEN: 'ADMIN_USER_EMAIL_TAKEN',
  PASSKEY_TAKEN: 'ADMIN_USER_PASSKEY_TAKEN',
  /** The first Administrator exists, so the wizard is closed for good (ADR-014 §2). */
  SETUP_ALREADY_COMPLETED: 'SETUP_ALREADY_COMPLETED',
} as const;

/**
 * Status of an administrative account (RF-11). Only an enabled one signs in; an
 * Administrator created by Human Resources waits as pending (CA-45).
 */
export const AdminUserStatuses = {
  PENDING: 'PENDING',
  ENABLED: 'ENABLED',
  DISABLED: 'DISABLED',
} as const;

export type AdminUserStatus = (typeof AdminUserStatuses)[keyof typeof AdminUserStatuses];
