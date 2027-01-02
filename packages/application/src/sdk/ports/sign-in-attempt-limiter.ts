/** Whose failures are counted together (ADR-023 §2). */
export interface SignInSubject {
  /** Separates the accounts of the admin web from those of the app. */
  readonly realm: 'ADMIN_WEB' | 'MOBILE_APP';
  /** Normalized username, whether or not the account exists. */
  readonly username: string;
  readonly ipAddress: string | undefined;
}

export interface SignInAttempt {
  readonly attemptId: string;
  /** Milliseconds left to wait; 0 when the attempt may go on. */
  readonly waitMs: number;
}

/**
 * Slows down password guessing per account and per IP address, never for good (ADR-023 §2).
 *
 * An attempt counts as failed from the start, in one atomic step, so many simultaneous
 * attempts cannot all get in before the first failure is counted.
 */
export interface SignInAttemptLimiter {
  /** Counts the attempt, unless its account or address must still wait. */
  begin(subject: SignInSubject): Promise<SignInAttempt>;

  /** The password was right: forgets the account's failures and this attempt of the address. */
  succeed(subject: SignInSubject, attemptId: string): Promise<void>;
}

export const SIGN_IN_ATTEMPT_LIMITER = Symbol('SignInAttemptLimiter');
