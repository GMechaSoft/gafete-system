/** Unguessable bearer tokens, such as a session's (ADR-015 §1). */
export interface SecretTokens {
  /** 32 random bytes from a CSPRNG, base64url. */
  issue(): string;

  /**
   * One-way digest to store or compare in place of a high-entropy secret. Not for passwords,
   * which need `PasswordHasher`.
   */
  fingerprint(secret: string): string;
}

export const SECRET_TOKENS = Symbol('SecretTokens');
