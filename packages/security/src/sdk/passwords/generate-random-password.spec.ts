import { describe, expect, it } from 'vitest';
import {
  GENERATED_PASSWORD_LENGTH,
  READABLE_PASSWORD_ALPHABET,
  generateRandomPassword,
} from './generate-random-password.js';

describe('generateRandomPassword', () => {
  it('draws 16 characters from the readable alphabet, about 79 bits (CA-28)', () => {
    const password = generateRandomPassword();

    expect(password).toHaveLength(GENERATED_PASSWORD_LENGTH);
    expect(password).toMatch(/^[a-hjkmnp-z2-9]{16}$/);
    expect(READABLE_PASSWORD_ALPHABET).toHaveLength(31);
    expect(
      GENERATED_PASSWORD_LENGTH * Math.log2(READABLE_PASSWORD_ALPHABET.length),
    ).toBeGreaterThan(79);
  });

  it('never repeats a password and uses the whole alphabet (CA-28)', () => {
    const passwords = Array.from({ length: 2_000 }, () => generateRandomPassword());

    expect(new Set(passwords).size).toBe(passwords.length);
    expect(new Set(passwords.join(''))).toEqual(new Set(READABLE_PASSWORD_ALPHABET));
  });

  it('accepts another length and alphabet', () => {
    expect(generateRandomPassword(8, 'ab')).toMatch(/^[ab]{8}$/);
  });

  it.each([
    [0, READABLE_PASSWORD_ALPHABET],
    [1.5, READABLE_PASSWORD_ALPHABET],
    [16, 'a'],
    [16, 'aab'],
  ])('rejects length %d with alphabet %j', (length, alphabet) => {
    expect(() => generateRandomPassword(length, alphabet)).toThrow(RangeError);
  });
});
