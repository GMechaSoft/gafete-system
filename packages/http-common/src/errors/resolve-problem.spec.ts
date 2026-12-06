import {
  BusinessRuleViolationError,
  ConflictError,
  DomainValidationError,
  ForbiddenError,
  NotFoundError,
  RateLimitExceededError,
  UnauthorizedError,
} from '@core/application';
import {
  BadRequestException,
  InternalServerErrorException,
  NotFoundException,
} from '@nestjs/common';
import { describe, expect, it } from 'vitest';
import { RequestValidationError } from './request-validation-error.js';
import { resolveProblem } from './resolve-problem.js';

const issue = { field: 'name', code: 'NOT_BLANK', params: {} };

describe('resolveProblem (ADR-008 mapping)', () => {
  it.each([
    ['domain validation', new DomainValidationError([issue]), 400, 'VALIDATION_FAILED'],
    ['request validation', new RequestValidationError([issue]), 400, 'REQUEST_VALIDATION_FAILED'],
    [
      'business rule',
      new BusinessRuleViolationError('COLLABORATOR_INACTIVE', 'x'),
      422,
      'COLLABORATOR_INACTIVE',
    ],
    ['not found', new NotFoundError('BADGE_NOT_VERIFIABLE'), 404, 'BADGE_NOT_VERIFIABLE'],
    ['conflict', new ConflictError(), 409, 'CONFLICT'],
    ['unauthenticated', new UnauthorizedError(), 401, 'UNAUTHORIZED'],
    ['forbidden', new ForbiddenError(), 403, 'FORBIDDEN'],
    ['rate limit', new RateLimitExceededError(9_500), 429, 'RATE_LIMIT_EXCEEDED'],
  ])('maps %s to %i', (_name, exception, status, code) => {
    const resolution = resolveProblem(exception);

    expect(resolution.status).toBe(status);
    expect(resolution.code).toBe(code);
    expect(resolution.expected).toBe(true);
  });

  it('carries every validation issue', () => {
    expect(resolveProblem(new DomainValidationError([issue])).errors).toEqual([issue]);
  });

  it('carries the Retry-After seconds of a rate limit', () => {
    expect(resolveProblem(new RateLimitExceededError(9_500)).retryAfterSeconds).toBe(10);
  });

  it('maps framework client errors to their status with a generic code', () => {
    expect(resolveProblem(new NotFoundException('Cannot GET /x'))).toEqual({
      status: 404,
      code: 'NOT_FOUND',
      expected: true,
    });
    expect(resolveProblem(new BadRequestException()).code).toBe('BAD_REQUEST');
  });

  it('maps exposed http-errors from middleware (e.g. malformed JSON)', () => {
    const parseError = Object.assign(new SyntaxError('Unexpected token'), {
      status: 400,
      expose: true,
    });

    expect(resolveProblem(parseError)).toMatchObject({ status: 400, code: 'BAD_REQUEST' });
  });

  it.each([
    ['a plain Error', new Error('boom')],
    ['a framework 5xx', new InternalServerErrorException()],
    ['a non-exposed http error', Object.assign(new Error('x'), { status: 400, expose: false })],
    ['a thrown string', 'boom'],
    ['undefined', undefined],
  ])('answers %s with a generic 500', (_name, exception) => {
    expect(resolveProblem(exception)).toEqual({
      status: 500,
      code: 'INTERNAL_ERROR',
      expected: false,
    });
  });
});
