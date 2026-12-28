/** Audit event types of the administrative accounts (RF-09, RF-11). */
export const AdminIdentityAuditEvents = {
  ADMINISTRATOR_CREATED: 'ADMINISTRATOR_CREATED',
} as const;

/** How an Administrator was created or enabled outside a session (ADR-014 §5). */
export const AdminIdentityAuditSources = {
  SETUP_WIZARD: 'setup-wizard',
} as const;
