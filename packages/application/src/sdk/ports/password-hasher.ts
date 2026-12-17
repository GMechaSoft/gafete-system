/**
 * Slow password hashing (Argon2id, ADR-018). Implementations run off the event loop and
 * never log or keep the password.
 */
export interface PasswordHasher {
  /** Hashes the password with a fresh salt into a self-describing string (PHC format). */
  hash(password: string): Promise<string>;

  /**
   * Whether the password matches the stored hash, compared in constant time. A malformed
   * hash never matches.
   */
  verify(password: string, passwordHash: string): Promise<boolean>;
}

export const PASSWORD_HASHER = Symbol('PasswordHasher');
