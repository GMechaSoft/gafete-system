import { describe, expect, it } from 'vitest';
import {
  createRegistrationResponse,
  SoftwareAuthenticator,
} from '../testing/software-authenticator.js';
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

describe('SimpleWebAuthnPasskeyVerifier authentication', () => {
  const { id: rpId, origin } = relyingParty;

  async function registeredPasskey(authenticator: SoftwareAuthenticator) {
    const { challenge } = await verifier.createRegistration(user);
    const answer = authenticator.register({ challenge, origin, rpId });
    const passkey = await verifier.verifyRegistration(challenge, answer);
    if (!passkey) throw new Error('The test passkey was not registered.');
    return { ...passkey, registeredAt: new Date() };
  }

  it('recognizes which registered passkey signed (CA-32, CA-37)', async () => {
    const [first, second] = [new SoftwareAuthenticator(), new SoftwareAuthenticator()];
    const allowed = [await registeredPasskey(first), await registeredPasskey(second)];
    const { challenge, options } = await verifier.createAuthentication(allowed);

    expect(options).toMatchObject({
      challenge,
      rpId,
      userVerification: 'required',
      allowCredentials: allowed.map(({ credentialId }) => ({ id: credentialId })),
    });
    const answer = second.authenticate({ challenge, origin, rpId, counter: 7 });
    expect(await verifier.verifyAuthentication(challenge, answer, allowed)).toEqual({
      credentialId: allowed[1]?.credentialId,
      signatureCounter: 7,
    });
  });

  it("rejects another user's passkey (CA-32)", async () => {
    const stranger = new SoftwareAuthenticator();
    const allowed = [await registeredPasskey(new SoftwareAuthenticator())];
    const answer = stranger.authenticate({ challenge: 'Y2hhbGxlbmdl', origin, rpId });

    expect(await verifier.verifyAuthentication('Y2hhbGxlbmdl', answer, allowed)).toBeNull();
    const forged = { ...answer, id: allowed[0]?.credentialId, rawId: allowed[0]?.credentialId };
    expect(await verifier.verifyAuthentication('Y2hhbGxlbmdl', forged, allowed)).toBeNull();
  });

  it.each([
    ['another challenge', { challenge: 'b3RoZXI' }],
    ['another origin', { origin: 'https://phishing.example.com' }],
    ['another domain', { rpId: 'example.org' }],
    ['no user verification', { userVerified: false }],
    ['a counter that goes back', { counter: 4 }],
  ])('rejects %s', async (_label, changes) => {
    const authenticator = new SoftwareAuthenticator();
    const passkey = { ...(await registeredPasskey(authenticator)), signatureCounter: 5 };
    const { challenge } = await verifier.createAuthentication([passkey]);
    const valid = { challenge, origin, rpId, counter: 6 };

    const answer = authenticator.authenticate({ ...valid, ...changes });
    expect(await verifier.verifyAuthentication(challenge, answer, [passkey])).toBeNull();
    const accepted = authenticator.authenticate(valid);
    expect(await verifier.verifyAuthentication(challenge, accepted, [passkey])).not.toBeNull();
  });

  it('asks not to register the same authenticator twice (CA-37)', async () => {
    const passkey = await registeredPasskey(new SoftwareAuthenticator());

    expect((await verifier.createRegistration(user, [passkey])).options).toMatchObject({
      excludeCredentials: [{ id: passkey.credentialId }],
    });
  });
});
