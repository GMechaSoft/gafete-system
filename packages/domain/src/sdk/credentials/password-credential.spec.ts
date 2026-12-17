import { describe, expect, it } from 'vitest';
import type { Clock } from '../time/clock.js';
import { DomainValidationError } from '../validation/domain-validation-error.js';
import { PasswordCredential } from './password-credential.js';

function clockAt(instant: string, timeZone = 'America/Bogota'): Clock {
  return { now: () => new Date(instant), timeZone };
}

describe('PasswordCredential', () => {
  describe('generated', () => {
    it('must be changed and expires when the issuing day ends in the configured time zone', () => {
      // 2026-12-06 21:00 in Bogota; the day ends at 2026-12-07 05:00 UTC.
      const credential = PasswordCredential.generated(
        '$argon2id$hash',
        clockAt('2026-12-07T02:00:00Z'),
      );

      expect(credential.passwordHash).toBe('$argon2id$hash');
      expect(credential.mustChangePassword).toBe(true);
      expect(credential.expiresAt?.toISOString()).toBe('2026-12-07T05:00:00.000Z');
    });

    it('rejects a blank hash', () => {
      expect(() => PasswordCredential.generated('  ', clockAt('2026-12-06T12:00:00Z'))).toThrow(
        DomainValidationError,
      );
    });
  });

  describe('hasExpired', () => {
    const credential = PasswordCredential.generated(
      '$argon2id$hash',
      clockAt('2026-12-06T12:00:00Z'),
    );

    it.each([
      ['2026-12-07T04:59:59.999Z', false],
      ['2026-12-07T05:00:00.000Z', true],
      ['2026-12-08T00:00:00.000Z', true],
    ])('at %s is %s', (instant, hasExpired) => {
      expect(credential.hasExpired(clockAt(instant))).toBe(hasExpired);
    });

    it('never expires without an expiry date', () => {
      const chosen = PasswordCredential.reconstitute('$argon2id$hash', false, null);

      expect(chosen.hasExpired(clockAt('2099-01-01T00:00:00Z'))).toBe(false);
    });
  });
});
