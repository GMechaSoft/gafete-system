import type { PasskeyChallengeStore, PendingPasskeyRegistration } from '@core/application';
import type { Redis } from 'ioredis';
import { PendingPasskeyRegistrationMapper } from './pending-passkey-registration.mapper.js';

const KEY_PREFIX = 'passkey-registration:';

/** Single-use WebAuthn challenges: `SET EX` to store and an atomic `GETDEL` to consume. */
export class RedisPasskeyChallengeStore implements PasskeyChallengeStore {
  readonly #mapper = new PendingPasskeyRegistrationMapper();

  constructor(private readonly client: Pick<Redis, 'set' | 'getdel'>) {}

  async save(
    registrationId: string,
    registration: PendingPasskeyRegistration,
    ttlSeconds: number,
  ): Promise<void> {
    const value = this.#mapper.toPersistence(registration);
    await this.client.set(KEY_PREFIX + registrationId, value, 'EX', ttlSeconds);
  }

  async consume(registrationId: string): Promise<PendingPasskeyRegistration | null> {
    const value = await this.client.getdel(KEY_PREFIX + registrationId);
    return value === null ? null : this.#mapper.toDomain(value);
  }
}
