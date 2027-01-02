import type { AdminSession } from './admin-session.js';

/** Which stored sessions no longer work, whoever they belong to. */
export interface InactiveSessionBounds {
  /** Sessions whose lifetime ended at or before this instant. */
  readonly expiredBy: Date;
  /** Sessions not kept signed in and unused since this instant. */
  readonly idleSince: Date;
}

/** Stores admin web sessions (ADR-015 §1). A deleted session stops working at once. */
export interface AdminSessionRepository {
  add(session: AdminSession): Promise<void>;

  findByTokenHash(tokenHash: string): Promise<AdminSession | null>;

  /** Each write touches one column, so concurrent requests never undo each other. */
  saveActivity(sessionId: string, lastActivityAt: Date): Promise<void>;
  savePasskeyVerification(sessionId: string, verifiedAt: Date): Promise<void>;

  remove(sessionId: string): Promise<void>;

  /** Closes every session of an account and returns how many there were (ADR-015 §5). */
  removeAllOf(adminUserId: string): Promise<number>;

  removeInactive(bounds: InactiveSessionBounds): Promise<void>;
}

export const ADMIN_SESSION_REPOSITORY = Symbol('AdminSessionRepository');
