import type { UniqueViolationReader } from '@adapters/persistence-typeorm-base';
import { QueryFailedError } from 'typeorm';

/** SQLSTATE `unique_violation`. */
const UNIQUE_VIOLATION = '23505';

interface PostgresDriverError {
  readonly code?: unknown;
  readonly constraint?: unknown;
}

/** Reads the violated constraint from a `pg` driver error (ADR-022 §2). */
export const readPostgresUniqueViolation: UniqueViolationReader = (error) => {
  if (!(error instanceof QueryFailedError)) return undefined;
  const driverError = error.driverError as PostgresDriverError;
  return driverError.code === UNIQUE_VIOLATION && typeof driverError.constraint === 'string'
    ? driverError.constraint
    : undefined;
};
