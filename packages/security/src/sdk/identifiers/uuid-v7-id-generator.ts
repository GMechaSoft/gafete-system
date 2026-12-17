import { randomUUIDv7 as createUuidV7 } from 'node:crypto';
import type { IdGenerator } from '@core/application';

/**
 * UUIDv7 from `node:crypto` (ADR-010 §1): a millisecond timestamp, so new rows land near the
 * end of the primary key index, plus 74 random bits (not ordered within one millisecond).
 * An identifier, never a secret.
 */
export class UuidV7IdGenerator implements IdGenerator {
  newId(): string {
    return createUuidV7();
  }
}
