/**
 * WebAuthn exchanges waiting for the browser's answer, by purpose. An answer given for one
 * purpose never works for another.
 */
export interface PasskeyCeremonies {
  /** The passkey of the first Administrator, before the account exists (ADR-023 §3). */
  readonly SETUP: {
    readonly challenge: string;
    readonly userId: string;
    /** Normalized username the passkey was asked for. */
    readonly username: string;
  };
  /** Second step of a sign-in whose password was right (ADR-024 §1). */
  readonly SIGN_IN: {
    readonly challenge: string;
    readonly userId: string;
    /** Whether the user registers their first passkey instead of proving one (CA-33). */
    readonly registersPasskey: boolean;
    /** Digest of the credential that was proved: changing the password voids the sign-in. */
    readonly credentialFingerprint: string;
    readonly keepSignedIn: boolean;
  };
  readonly REAUTHENTICATION: { readonly challenge: string; readonly sessionId: string };
  readonly PASSKEY_ADDITION: { readonly challenge: string; readonly sessionId: string };
}

export type PasskeyCeremonyPurpose = keyof PasskeyCeremonies;

/** Short-lived, single-use WebAuthn challenges (ADR-013 §4). */
export interface PasskeyCeremonyStore {
  save<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
    ceremony: PasskeyCeremonies[TPurpose],
    ttlSeconds: number,
  ): Promise<void>;

  /** Reads and deletes in one atomic step; `null` when unknown, expired or already used. */
  consume<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
  ): Promise<PasskeyCeremonies[TPurpose] | null>;
}

export const PASSKEY_CEREMONY_STORE = Symbol('PasskeyCeremonyStore');

/** Time to complete the passkey prompt, including a phone or a security key (ADR-023 §3). */
export const PASSKEY_CEREMONY_TTL_SECONDS = 300;
