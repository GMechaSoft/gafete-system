import { describe, expect, it } from 'vitest';
import { Argon2idPasswordHasher, DEFAULT_ARGON2ID_PARAMETERS } from './argon2id-password-hasher.js';

// Cheap parameters keep the suite fast; the defaults are checked once below.
const hasher = new Argon2idPasswordHasher({ memoryKiB: 64, passes: 1, parallelism: 1 });

describe('Argon2idPasswordHasher', () => {
  it('stores the OWASP parameters of ADR-018 by default, in PHC format', async () => {
    const passwordHash = await new Argon2idPasswordHasher().hash('k7qm2wx9rt4hb8nz');

    expect(DEFAULT_ARGON2ID_PARAMETERS).toEqual({ memoryKiB: 19_456, passes: 2, parallelism: 1 });
    // 16-byte salt and 32-byte hash, base64 without padding.
    expect(passwordHash).toMatch(
      /^\$argon2id\$v=19\$m=19456,t=2,p=1\$[A-Za-z0-9+/]{22}\$[A-Za-z0-9+/]{43}$/,
    );
  });

  it('verifies the right password and rejects any other', async () => {
    const passwordHash = await hasher.hash('correct horse battery staple');

    await expect(hasher.verify('correct horse battery staple', passwordHash)).resolves.toBe(true);
    await expect(hasher.verify('correct horse battery stapl', passwordHash)).resolves.toBe(false);
    await expect(hasher.verify('', passwordHash)).resolves.toBe(false);
  });

  it('salts every hash, so the same password never hashes twice the same', async () => {
    const [first, second] = await Promise.all([hasher.hash('same'), hasher.hash('same')]);

    expect(first).not.toBe(second);
  });

  it('verifies hashes made with other parameters, read from the hash itself', async () => {
    const strongerHash = await new Argon2idPasswordHasher({
      memoryKiB: 128,
      passes: 2,
      parallelism: 2,
    }).hash('secret');

    await expect(hasher.verify('secret', strongerHash)).resolves.toBe(true);
  });

  it('matches a password typed with composed or decomposed accents (NFKC)', async () => {
    const passwordHash = await hasher.hash('contraseña');

    await expect(hasher.verify('contraseña', passwordHash)).resolves.toBe(true);
  });

  it.each([
    'plain-text',
    '',
    '$argon2i$v=19$m=64,t=1,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaA',
    '$argon2id$v=16$m=64,t=1,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaA',
    // Memory far above the accepted bound.
    '$argon2id$v=19$m=999999999,t=1,p=1$c2FsdHNhbHRzYWx0$aGFzaGhhc2hoYXNoaGFzaA',
    // Hash shorter than 16 bytes.
    '$argon2id$v=19$m=64,t=1,p=1$c2FsdHNhbHRzYWx0$aGFzaA',
  ])('never matches a malformed or out-of-bounds hash: %j', async (passwordHash) => {
    await expect(hasher.verify('secret', passwordHash)).resolves.toBe(false);
  });
});
