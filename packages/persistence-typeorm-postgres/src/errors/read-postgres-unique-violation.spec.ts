import { describe, expect, it } from 'vitest';
import { QueryFailedError } from 'typeorm';
import { readPostgresUniqueViolation } from './read-postgres-unique-violation.js';

function queryFailed(driverError: Record<string, unknown>): QueryFailedError {
  return new QueryFailedError('INSERT ...', [], Object.assign(new Error('failed'), driverError));
}

describe('readPostgresUniqueViolation', () => {
  it('returns the constraint of a unique violation', () => {
    const error = queryFailed({ code: '23505', constraint: 'uq_collaborators_username' });

    expect(readPostgresUniqueViolation(error)).toBe('uq_collaborators_username');
  });

  it.each([
    ['another SQLSTATE', queryFailed({ code: '23503', constraint: 'fk_something' })],
    ['a violation without a constraint name', queryFailed({ code: '23505' })],
    ['an error that is not a query failure', new Error('connection lost')],
    ['a non-error value', 'oops'],
  ])('ignores %s', (_label, error) => {
    expect(readPostgresUniqueViolation(error)).toBeUndefined();
  });
});
