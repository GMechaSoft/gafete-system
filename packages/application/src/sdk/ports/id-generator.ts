/**
 * Creates identifiers for entities and events: UUIDv7, assigned by the application before
 * storing or publishing (ADR-010 §1). Never a secret: verification codes use a CSPRNG.
 */
export interface IdGenerator {
  newId(): string;
}

export const ID_GENERATOR = Symbol('IdGenerator');
