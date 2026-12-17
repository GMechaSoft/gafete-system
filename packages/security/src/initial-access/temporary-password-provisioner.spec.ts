import { describe, expect, it } from 'vitest';
import { Argon2idPasswordHasher } from '../sdk/passwords/argon2id-password-hasher.js';
import { TemporaryPasswordProvisioner } from './temporary-password-provisioner.js';

const hasher = new Argon2idPasswordHasher({ memoryKiB: 64, passes: 1, parallelism: 1 });

describe('TemporaryPasswordProvisioner', () => {
  it('returns a random temporary password and only its hash to store', async () => {
    const issued = await new TemporaryPasswordProvisioner(hasher).issue();

    expect(issued.result.kind).toBe('TEMPORARY_PASSWORD');
    expect(issued.result.temporaryPassword).toMatch(/^[a-hjkmnp-z2-9]{16}$/);
    expect(issued.passwordHash).not.toContain(issued.result.temporaryPassword);
    await expect(hasher.verify(issued.result.temporaryPassword, issued.passwordHash)).resolves.toBe(
      true,
    );
  });

  it('gives each account its own password (CA-28)', async () => {
    const provisioner = new TemporaryPasswordProvisioner(hasher);

    const [first, second] = await Promise.all([provisioner.issue(), provisioner.issue()]);

    expect(first.result.temporaryPassword).not.toBe(second.result.temporaryPassword);
  });
});
