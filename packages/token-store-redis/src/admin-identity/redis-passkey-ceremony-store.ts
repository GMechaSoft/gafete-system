import type {
  PasskeyCeremonies,
  PasskeyCeremonyPurpose,
  PasskeyCeremonyStore,
} from '@core/application';
import type { Redis } from 'ioredis';
import { PasskeyCeremonyMapper } from './passkey-ceremony.mapper.js';

/** Single-use WebAuthn challenges: `SET EX` to store and an atomic `GETDEL` to consume. */
export class RedisPasskeyCeremonyStore implements PasskeyCeremonyStore {
  constructor(private readonly client: Pick<Redis, 'set' | 'getdel'>) {}

  async save<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
    ceremony: PasskeyCeremonies[TPurpose],
    ttlSeconds: number,
  ): Promise<void> {
    const value = new PasskeyCeremonyMapper<TPurpose>().toPersistence(ceremony);
    await this.client.set(keyOf(purpose, ceremonyId), value, 'EX', ttlSeconds);
  }

  async consume<TPurpose extends PasskeyCeremonyPurpose>(
    purpose: TPurpose,
    ceremonyId: string,
  ): Promise<PasskeyCeremonies[TPurpose] | null> {
    const value = await this.client.getdel(keyOf(purpose, ceremonyId));
    return value === null ? null : new PasskeyCeremonyMapper<TPurpose>().toDomain(value);
  }
}

/** The purpose is part of the key, so an id of one purpose finds nothing under another. */
function keyOf(purpose: PasskeyCeremonyPurpose, ceremonyId: string): string {
  return `passkey-ceremony:${purpose}:${ceremonyId}`;
}
