import { DomainError } from '@core/domain';
import { describe, expect, it } from 'vitest';
import { ForbiddenError, RateLimitExceededError } from './application-errors.js';

describe('ForbiddenError', () => {
  it('belongs to the framework-free error hierarchy', () => {
    const error = new ForbiddenError();

    expect(error).toBeInstanceOf(DomainError);
    expect(error.code).toBe('FORBIDDEN');
  });
});

describe('RateLimitExceededError', () => {
  it.each([
    [10_000, 10],
    [9_001, 10],
    [1, 1],
    [0, 1],
    [-5, 1],
    [Number.NaN, 1],
  ])('turns %d ms into a Retry-After of %d s', (retryAfterMs, expectedSeconds) => {
    expect(new RateLimitExceededError(retryAfterMs).retryAfterSeconds).toBe(expectedSeconds);
  });

  it('accepts a specific code, e.g. the badge issuance limit', () => {
    expect(new RateLimitExceededError(1_000, 'BADGE_ISSUANCE_RATE_LIMITED').code).toBe(
      'BADGE_ISSUANCE_RATE_LIMITED',
    );
  });
});
