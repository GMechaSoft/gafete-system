import type { Clock } from '../sdk/time/clock.js';

/** Durations of the admin web session, configurable per deployment (ADR-015 §3–4). */
export interface AdminSessionPolicy {
  /** Inactivity that ends a session opened without "Keep me signed in". */
  readonly idleTimeoutMs: number;
  /** Longest life of any session, however much it is used. */
  readonly absoluteLifetimeMs: number;
  /** How long a passkey verification allows sensitive actions. */
  readonly reauthenticationWindowMs: number;
}

export const ADMIN_SESSION_POLICY = Symbol('AdminSessionPolicy');

/** Activity is stored at most this often, so not every request writes (ADR-015 §3). */
const ACTIVITY_RESOLUTION_MS = 60_000;

export interface AdminSessionState {
  readonly id: string;
  /** Digest of the token in the cookie; the token itself is never stored (ADR-015 §1). */
  readonly tokenHash: string;
  readonly adminUserId: string;
  readonly keepSignedIn: boolean;
  readonly createdAt: Date;
  readonly lastActivityAt: Date;
  /** Exclusive bound, fixed when the session opens. */
  readonly expiresAt: Date;
  /** Last time the user proved a passkey in this session. */
  readonly passkeyVerifiedAt: Date;
}

/** A session of the admin web app (ADR-015). Revoking it deletes it. */
export class AdminSession {
  #state: AdminSessionState;

  private constructor(state: AdminSessionState) {
    this.#state = state;
  }

  /** Opened only once both sign-in factors are proved (CA-32), so the passkey is fresh. */
  static open(
    identity: Pick<AdminSessionState, 'id' | 'tokenHash' | 'adminUserId' | 'keepSignedIn'>,
    policy: AdminSessionPolicy,
    clock: Clock,
  ): AdminSession {
    const now = clock.now();
    return new AdminSession({
      ...identity,
      createdAt: now,
      lastActivityAt: now,
      expiresAt: new Date(now.getTime() + policy.absoluteLifetimeMs),
      passkeyVerifiedAt: now,
    });
  }

  /** Rebuilds a stored session without validating it; for persistence mappers only (ADR-007). */
  static reconstitute(state: AdminSessionState): AdminSession {
    return new AdminSession({ ...state });
  }

  get id(): string {
    return this.#state.id;
  }

  get tokenHash(): string {
    return this.#state.tokenHash;
  }

  get adminUserId(): string {
    return this.#state.adminUserId;
  }

  get keepSignedIn(): boolean {
    return this.#state.keepSignedIn;
  }

  get createdAt(): Date {
    return this.#state.createdAt;
  }

  get lastActivityAt(): Date {
    return this.#state.lastActivityAt;
  }

  get expiresAt(): Date {
    return this.#state.expiresAt;
  }

  get passkeyVerifiedAt(): Date {
    return this.#state.passkeyVerifiedAt;
  }

  /** Whether the session still works: within its lifetime and, unless kept, not idle (CA-55). */
  isActive(policy: AdminSessionPolicy, clock: Clock): boolean {
    const now = clock.now().getTime();
    if (now >= this.expiresAt.getTime()) return false;
    return this.keepSignedIn || now - this.lastActivityAt.getTime() < policy.idleTimeoutMs;
  }

  /** Notes that the session is in use. Returns whether the change is worth storing. */
  recordActivity(clock: Clock): boolean {
    const now = clock.now();
    if (now.getTime() - this.lastActivityAt.getTime() < ACTIVITY_RESOLUTION_MS) return false;
    this.#state = { ...this.#state, lastActivityAt: now };
    return true;
  }
}

/** Whether a passkey verification is recent enough for a sensitive action (CA-56). */
export function isRecentPasskeyVerification(
  passkeyVerifiedAt: Date,
  policy: AdminSessionPolicy,
  clock: Clock,
): boolean {
  return clock.now().getTime() - passkeyVerifiedAt.getTime() < policy.reauthenticationWindowMs;
}
