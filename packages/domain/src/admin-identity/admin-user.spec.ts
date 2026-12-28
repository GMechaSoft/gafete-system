import { describe, expect, it } from 'vitest';
import { COMMON_PASSWORD_CODE } from '../sdk/credentials/chosen-password.js';
import { PasswordCredential } from '../sdk/credentials/password-credential.js';
import type { Clock } from '../sdk/time/clock.js';
import { DomainValidationError } from '../sdk/validation/domain-validation-error.js';
import { AdminUser } from './admin-user.js';
import type { Passkey } from './passkey.js';

const NOW = new Date('2026-12-28T15:00:00Z');
const clock: Clock = { now: () => NOW, timeZone: 'America/Bogota' };
const passkey: Passkey = {
  credentialId: 'Y3JlZA',
  publicKey: 'a2V5',
  signatureCounter: 0,
  transports: ['internal'],
  registeredAt: NOW,
};
const isCommonPassword = (password: string): boolean => password === 'password1234';

function issuesOf(action: () => unknown): string[] {
  try {
    action();
  } catch (error) {
    if (error instanceof DomainValidationError) {
      return error.issues.map((issue) => `${issue.field}:${issue.code}`);
    }
    throw error;
  }
  return [];
}

describe('AdminUser.checkRegistration', () => {
  it('returns the profile normalized to lower case', () => {
    const profile = AdminUser.checkRegistration(
      { username: '  Ana.Perez ', email: 'Ana@Example.COM' },
      'correct horse battery',
      isCommonPassword,
    );

    expect(profile).toEqual({ username: 'ana.perez', email: 'ana@example.com' });
  });

  it('reports every invalid field at once', () => {
    const issues = issuesOf(() =>
      AdminUser.checkRegistration({ username: ' ', email: 'nope' }, 'short', isCommonPassword),
    );

    expect(issues).toEqual(['username:NOT_BLANK', 'email:MATCHES', 'password:LENGTH_BETWEEN']);
  });

  it.each([
    ['11 characters', 'a'.repeat(11), ['password:LENGTH_BETWEEN']],
    ['12 characters', 'a'.repeat(12), []],
    ['12 emoji, counted as code points', '🔑'.repeat(12), []],
    ['128 characters', 'a'.repeat(128), []],
    ['129 characters', 'a'.repeat(129), ['password:LENGTH_BETWEEN']],
    ['only spaces', ' '.repeat(20), ['password:NOT_BLANK']],
    ['a common password', 'password1234', [`password:${COMMON_PASSWORD_CODE}`]],
  ])('applies the password policy to %s (ADR-023)', (_label, password, expected) => {
    const profile = { username: 'ana', email: 'ana@example.com' };

    expect(
      issuesOf(() => AdminUser.checkRegistration(profile, password, isCommonPassword)),
    ).toEqual(expected);
  });
});

describe('AdminUser.createFirstAdministrator', () => {
  const credential = PasswordCredential.chosen('$argon2id$h');

  it('creates an enabled Administrator with its passkey (CA-34)', () => {
    const admin = AdminUser.createFirstAdministrator(
      'admin-1',
      { username: 'Ana', email: 'ANA@example.com' },
      credential,
      passkey,
      clock,
    );

    expect(admin).toMatchObject({
      id: 'admin-1',
      username: 'ana',
      email: 'ana@example.com',
      role: 'ADMINISTRATOR',
      status: 'ENABLED',
      passkeys: [passkey],
      createdAt: NOW,
    });
    expect(admin.credential).toMatchObject({ mustChangePassword: false, expiresAt: null });
  });

  it('never skips the profile rules', () => {
    const profile = { username: 'no spaces allowed', email: 'ana@example.com' };

    expect(
      issuesOf(() =>
        AdminUser.createFirstAdministrator('admin-1', profile, credential, passkey, clock),
      ),
    ).toEqual(['username:MATCHES']);
  });
});
