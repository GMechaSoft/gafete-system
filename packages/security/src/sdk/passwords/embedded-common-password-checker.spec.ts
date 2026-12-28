import { describe, expect, it } from 'vitest';
import { COMMON_PASSWORDS } from './common-passwords.js';
import { EmbeddedCommonPasswordChecker } from './embedded-common-password-checker.js';

const checker = new EmbeddedCommonPasswordChecker();

describe('EmbeddedCommonPasswordChecker', () => {
  it('embeds the whole list', () => {
    expect(COMMON_PASSWORDS.size).toBeGreaterThan(1_000);
    expect([...COMMON_PASSWORDS].every((password) => password.length >= 12)).toBe(true);
  });

  it.each(['qwerty123456', 'QWERTY123456', 'ｑwerty123456'])('finds %s', (password) => {
    expect(checker.isCommon(password)).toBe(true);
  });

  it('accepts an uncommon passphrase', () => {
    expect(checker.isCommon('correct horse battery')).toBe(false);
  });
});
