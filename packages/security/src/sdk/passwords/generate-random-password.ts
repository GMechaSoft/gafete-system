import { randomInt } from 'node:crypto';

/**
 * Lower-case letters and digits without look-alikes (no `i`, `l`, `o`, `0`, `1`), easy to
 * read out or type on a phone (ADR-012 §2).
 */
export const READABLE_PASSWORD_ALPHABET = 'abcdefghjkmnpqrstuvwxyz23456789';

/** 16 characters of 31 symbols: about 79 bits of entropy (ADR-012 §2). */
export const GENERATED_PASSWORD_LENGTH = 16;

/**
 * A password drawn from a CSPRNG. `crypto.randomInt` picks each character uniformly,
 * without modulo bias, so every character carries log2(alphabet size) bits.
 */
export function generateRandomPassword(
  length: number = GENERATED_PASSWORD_LENGTH,
  alphabet: string = READABLE_PASSWORD_ALPHABET,
): string {
  if (!Number.isInteger(length) || length < 1) {
    throw new RangeError('The password length must be a positive integer.');
  }
  if (new Set(alphabet).size !== alphabet.length || alphabet.length < 2) {
    throw new RangeError('The alphabet needs at least two distinct characters, none repeated.');
  }
  let password = '';
  for (let position = 0; position < length; position += 1) {
    password += alphabet.charAt(randomInt(alphabet.length));
  }
  return password;
}
