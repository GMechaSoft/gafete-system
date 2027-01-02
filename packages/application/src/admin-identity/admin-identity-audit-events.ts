/** Audit event types of the administrative accounts (RF-09, RF-11, ADR-015 §7). */
export const AdminIdentityAuditEvents = {
  ADMINISTRATOR_CREATED: 'ADMINISTRATOR_CREATED',
  SIGNED_IN: 'ADMIN_SIGNED_IN',
  SIGN_IN_FAILED: 'ADMIN_SIGN_IN_FAILED',
  PASSWORD_CHANGED: 'ADMIN_PASSWORD_CHANGED',
  PASSKEY_REGISTERED: 'ADMIN_PASSKEY_REGISTERED',
  REAUTHENTICATED: 'ADMIN_REAUTHENTICATED',
  SIGNED_OUT: 'ADMIN_SIGNED_OUT',
  SESSIONS_REVOKED: 'ADMIN_SESSIONS_REVOKED',
} as const;

export type AdminIdentityAuditEvent =
  (typeof AdminIdentityAuditEvents)[keyof typeof AdminIdentityAuditEvents];

/** How an Administrator was created or enabled outside a session (ADR-014 §5). */
export const AdminIdentityAuditSources = {
  SETUP_WIZARD: 'setup-wizard',
} as const;
