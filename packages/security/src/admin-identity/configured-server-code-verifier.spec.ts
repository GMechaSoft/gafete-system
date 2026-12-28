import { describe, expect, it } from 'vitest';
import { ConfiguredServerCodeVerifier } from './configured-server-code-verifier.js';

describe('ConfiguredServerCodeVerifier', () => {
  it('accepts only the exact code', () => {
    const verifier = new ConfiguredServerCodeVerifier('the-server-code');

    expect(verifier.isConfigured).toBe(true);
    expect(verifier.matches('the-server-code')).toBe(true);
    expect(verifier.matches('The-server-code')).toBe(false);
    expect(verifier.matches('')).toBe(false);
  });

  it.each([undefined, ''])('matches nothing when the code is %j (CA-36)', (serverCode) => {
    const verifier = new ConfiguredServerCodeVerifier(serverCode);

    expect(verifier.isConfigured).toBe(false);
    expect(verifier.matches('')).toBe(false);
  });
});
