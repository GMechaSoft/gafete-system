import { ConflictError } from '@core/domain';
import type { UniqueViolationReader } from './unique-violation-reader.js';

/**
 * Runs a write and turns the violation of a known unique constraint into its domain
 * conflict (ADR-022 §2). Any other error passes through.
 */
export async function translateUniqueViolation(
  write: () => Promise<unknown>,
  readUniqueViolation: UniqueViolationReader,
  conflictCodesByConstraint: ReadonlyMap<string, string>,
): Promise<void> {
  try {
    await write();
  } catch (error) {
    const constraint = readUniqueViolation(error);
    const conflictCode = constraint && conflictCodesByConstraint.get(constraint);
    if (!conflictCode) throw error;
    const message = `Constraint ${constraint} rejected the write.`;
    throw new ConflictError(conflictCode, message, { cause: error });
  }
}
