/** Knows the passwords attackers try first (ADR-023 §1). */
export interface CommonPasswordChecker {
  /** Ignores case and compares in Unicode NFKC. */
  isCommon(password: string): boolean;
}

export const COMMON_PASSWORD_CHECKER = Symbol('CommonPasswordChecker');
