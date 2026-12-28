/** A passkey registration waiting for the browser's answer. */
export interface PendingPasskeyRegistration {
  readonly challenge: string;
  readonly userId: string;
  /** Normalized username the passkey was asked for. */
  readonly username: string;
}

/** Short-lived, single-use WebAuthn challenges (ADR-013 §4). */
export interface PasskeyChallengeStore {
  save(
    registrationId: string,
    registration: PendingPasskeyRegistration,
    ttlSeconds: number,
  ): Promise<void>;

  /** Reads and deletes in one atomic step; `null` when unknown, expired or already used. */
  consume(registrationId: string): Promise<PendingPasskeyRegistration | null>;
}

export const PASSKEY_CHALLENGE_STORE = Symbol('PasskeyChallengeStore');
