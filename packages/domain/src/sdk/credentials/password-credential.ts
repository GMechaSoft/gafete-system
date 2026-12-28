import type { Clock } from '../time/clock.js';
import { startOfNextDay } from '../time/start-of-next-day.js';
import { ValidationSet } from '../validation/validation-set.js';

/**
 * Password of an account, kept only as a slow hash (ADR-018).
 *
 * A password the system generates (initial or regenerated, ADR-012) must be changed on its
 * first use and expires at the end of the day it was issued, in the deployment's time zone
 * (RF-11). A password the user chose does neither.
 */
export class PasswordCredential {
  private constructor(
    readonly passwordHash: string,
    readonly mustChangePassword: boolean,
    /** Exclusive bound: the password works while `now < expiresAt`. `null` never expires. */
    readonly expiresAt: Date | null,
  ) {}

  /** A generated password: it must be changed and expires at the end of the current day. */
  static generated(passwordHash: string, clock: Clock): PasswordCredential {
    new ValidationSet('PASSWORD_CREDENTIAL_INVALID')
      .notBlank('passwordHash', passwordHash)
      .throwIfInvalid();
    return new PasswordCredential(passwordHash, true, startOfNextDay(clock.now(), clock.timeZone));
  }

  /** A password chosen by its user (ADR-023): no forced change and no expiry. */
  static chosen(passwordHash: string): PasswordCredential {
    new ValidationSet('PASSWORD_CREDENTIAL_INVALID')
      .notBlank('passwordHash', passwordHash)
      .throwIfInvalid();
    return new PasswordCredential(passwordHash, false, null);
  }

  /** Rebuilds a stored credential without validating it; for persistence mappers only (ADR-007). */
  static reconstitute(
    passwordHash: string,
    mustChangePassword: boolean,
    expiresAt: Date | null,
  ): PasswordCredential {
    return new PasswordCredential(passwordHash, mustChangePassword, expiresAt);
  }

  hasExpired(clock: Clock): boolean {
    return this.expiresAt !== null && clock.now().getTime() >= this.expiresAt.getTime();
  }
}
