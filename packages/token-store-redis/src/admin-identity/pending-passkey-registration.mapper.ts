import type { PersistenceMapper } from '@adapters/persistence-common';
import type { PendingPasskeyRegistration } from '@core/application';

/** Converts a pending registration to and from its Valkey value (ADR-007 §2). Stateless. */
export class PendingPasskeyRegistrationMapper implements PersistenceMapper<
  PendingPasskeyRegistration,
  string
> {
  toDomain(record: string): PendingPasskeyRegistration {
    const { challenge, userId, username } = JSON.parse(record) as PendingPasskeyRegistration;
    return { challenge, userId, username };
  }

  toPersistence({ challenge, userId, username }: PendingPasskeyRegistration): string {
    return JSON.stringify({ challenge, userId, username });
  }
}
