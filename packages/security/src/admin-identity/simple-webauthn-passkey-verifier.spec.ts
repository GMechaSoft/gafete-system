import { describe, expect, it } from 'vitest';
import { createRegistrationResponse } from '../testing/software-authenticator.js';
import { SimpleWebAuthnPasskeyVerifier } from './simple-webauthn-passkey-verifier.js';

const relyingParty = {
  name: 'Gafete',
  id: 'gafete.example.com',
  origin: 'https://gafete.example.com',
};
const verifier = new SimpleWebAuthnPasskeyVerifier(relyingParty);
const user = { userId: '019aed2c-6c00-7000-8000-000000000001', username: 'ana.perez' };

describe('SimpleWebAuthnPasskeyVerifier', () => {
  it('asks for a user-verified passkey on the admin web domain (ADR-013 §1, §5)', async () => {
    const { challenge, options } = await verifier.createRegistration(user);

    expect(options).toMatchObject({
      challenge,
      rp: { id: relyingParty.id, name: relyingParty.name },
      user: { name: user.username },
      attestation: 'none',
      authenticatorSelection: { userVerification: 'required' },
    });
    expect((await verifier.createRegistration(user)).challenge).not.toBe(challenge);
  });

  it('returns the passkey of a valid response', async () => {
    const { challenge } = await verifier.createRegistration(user);
    const response = createRegistrationResponse({
      challenge,
      origin: relyingParty.origin,
      rpId: relyingParty.id,
    });

    const passkey = await verifier.verifyRegistration(challenge, response);

    expect(passkey).toMatchObject({
      credentialId: response.id,
      signatureCounter: 0,
      transports: ['internal'],
    });
    expect(passkey?.publicKey).toMatch(/^[\w-]{50,}$/);
  });

  it.each([
    ['another challenge', { challenge: 'b3RoZXI' }],
    ['another origin', { origin: 'https://phishing.example.com' }],
    ['another domain', { rpId: 'example.org' }],
    ['no user verification', { userVerified: false }],
  ])('rejects a response with %s', async (_label, changes) => {
    const { challenge } = await verifier.createRegistration(user);
    const response = createRegistrationResponse({
      challenge,
      origin: relyingParty.origin,
      rpId: relyingParty.id,
      ...changes,
    });

    expect(await verifier.verifyRegistration(challenge, response)).toBeNull();
  });

  it.each([{}, { id: 1 }, { id: 'a', rawId: 'a', type: 'public-key', response: null }])(
    'rejects malformed JSON: %j',
    async (response) => {
      expect(await verifier.verifyRegistration('Y2hhbGxlbmdl', response)).toBeNull();
    },
  );
});
