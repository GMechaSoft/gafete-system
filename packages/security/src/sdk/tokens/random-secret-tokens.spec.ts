import { describe, expect, it } from 'vitest';
import { RandomSecretTokens } from './random-secret-tokens.js';

describe('RandomSecretTokens', () => {
  const tokens = new RandomSecretTokens();

  it('issues different 32-byte tokens', () => {
    const issued = Array.from({ length: 50 }, () => tokens.issue());

    expect(new Set(issued).size).toBe(50);
    for (const token of issued) expect(Buffer.from(token, 'base64url')).toHaveLength(32);
  });

  it('gives a stable digest that is not the token', () => {
    const token = tokens.issue();

    expect(tokens.fingerprint(token)).toMatch(/^[\w-]{43}$/);
    expect(tokens.fingerprint(token)).toBe(tokens.fingerprint(token));
    expect(tokens.fingerprint(token)).not.toBe(token);
  });
});
