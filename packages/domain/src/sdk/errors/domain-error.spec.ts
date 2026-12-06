import { describe, expect, it } from 'vitest';
import {
  BusinessRuleViolationError,
  ConflictError,
  DomainError,
  NotFoundError,
  UnauthorizedError,
} from './domain-error.js';

describe('DomainError hierarchy', () => {
  it.each([
    [new NotFoundError(), 'NOT_FOUND', 'NotFoundError'],
    [new ConflictError(), 'CONFLICT', 'ConflictError'],
    [new UnauthorizedError(), 'UNAUTHORIZED', 'UnauthorizedError'],
    [
      new BusinessRuleViolationError('COLLABORATOR_INACTIVE', 'Inactive.'),
      'COLLABORATOR_INACTIVE',
      'BusinessRuleViolationError',
    ],
  ])('%o carries a stable code and its class name', (error, code, name) => {
    expect(error).toBeInstanceOf(DomainError);
    expect(error).toBeInstanceOf(Error);
    expect(error.code).toBe(code);
    expect(error.name).toBe(name);
  });

  it('accepts a specific code, e.g. the single public badge-verification failure', () => {
    expect(new NotFoundError('BADGE_NOT_VERIFIABLE').code).toBe('BADGE_NOT_VERIFIABLE');
  });

  it('keeps the original cause for logs', () => {
    const cause = new Error('driver failure');

    expect(new ConflictError('CONFLICT', 'Duplicate.', { cause }).cause).toBe(cause);
  });
});
