import type { PersistenceMapper } from '@adapters/persistence-common';
import type { PasskeyCeremonies, PasskeyCeremonyPurpose } from '@core/application';

/**
 * Converts a WebAuthn ceremony to and from its Valkey value (ADR-007 §2). Stateless. Every
 * field is a string or a boolean, which JSON keeps as they are.
 */
export class PasskeyCeremonyMapper<
  TPurpose extends PasskeyCeremonyPurpose,
> implements PersistenceMapper<PasskeyCeremonies[TPurpose], string> {
  toDomain(record: string): PasskeyCeremonies[TPurpose] {
    return JSON.parse(record) as PasskeyCeremonies[TPurpose];
  }

  toPersistence(ceremony: PasskeyCeremonies[TPurpose]): string {
    return JSON.stringify(ceremony);
  }
}
