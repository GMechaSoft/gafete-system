// Ported from finance-app: ValidationSetTests, ValidationExtensionsTests and IfChangedTests,
// plus the cases specific to TypeScript (null handling, NaN, dates, code points).
import { describe, expect, it } from 'vitest';
import { DomainValidationError } from './domain-validation-error.js';
import { ValidationCodes } from './validation-issue.js';
import { ValidationSet } from './validation-set.js';

const codesOf = (set: ValidationSet): string[] => set.issues.map((issue) => issue.code);

describe('ValidationSet', () => {
  describe('state (ValidationSetTests)', () => {
    it('starts empty and valid, with the default error code', () => {
      const set = new ValidationSet();

      expect(set.issues).toEqual([]);
      expect(set.isValid).toBe(true);
      expect(set.errorCode).toBe(DomainValidationError.DEFAULT_CODE);
    });

    it('accepts an operation-specific error code', () => {
      expect(new ValidationSet('ENTITY_INVALID_FOR_CREATE').errorCode).toBe(
        'ENTITY_INVALID_FOR_CREATE',
      );
      expect(new ValidationSet().setErrorCode('ENTITY_INVALID_FOR_UPDATE').errorCode).toBe(
        'ENTITY_INVALID_FOR_UPDATE',
      );
    });

    it('becomes invalid once an error is added', () => {
      const set = new ValidationSet().addError('name', 'CUSTOM', { max: 3 });

      expect(set.isValid).toBe(false);
      expect(set.issues).toEqual([{ field: 'name', code: 'CUSTOM', params: { max: 3 } }]);
    });

    it('throws every accumulated issue with the set error code', () => {
      const set = new ValidationSet('ENTITY_INVALID_FOR_CREATE')
        .notBlank('name', ' ')
        .oneOf('status', 'RETIRED', ['ACTIVE', 'SUSPENDED']);

      const error = captureValidationError(() => {
        set.throwIfInvalid();
      });

      expect(error.code).toBe('ENTITY_INVALID_FOR_CREATE');
      expect(error.issues).toEqual([
        { field: 'name', code: ValidationCodes.NOT_BLANK, params: {} },
        {
          field: 'status',
          code: ValidationCodes.ONE_OF,
          params: { allowed: ['ACTIVE', 'SUSPENDED'] },
        },
      ]);
    });

    it('does not throw when valid', () => {
      expect(() => {
        new ValidationSet().throwIfInvalid();
      }).not.toThrow();
    });

    it('does not let callers mutate the accumulated issues', () => {
      const set = new ValidationSet().notBlank('name', '');
      (set.issues as unknown as unknown[]).length = 0;

      expect(set.issues).toHaveLength(1);
    });
  });

  describe('presence rules', () => {
    it('notNull fails on null and undefined only', () => {
      expect(codesOf(new ValidationSet().notNull('a', null).notNull('b', undefined))).toEqual([
        ValidationCodes.NOT_NULL,
        ValidationCodes.NOT_NULL,
      ]);
      expect(
        new ValidationSet().notNull('a', 'not null').notNull('b', 0).notNull('c', '').isValid,
      ).toBe(true);
    });

    it('notEmpty fails on missing or empty strings but accepts whitespace', () => {
      const set = new ValidationSet().notEmpty('a', '').notEmpty('b', null).notEmpty('c', ' ');

      expect(set.issues.map((issue) => issue.field)).toEqual(['a', 'b']);
    });

    it.each([undefined, null, '', '   ', '\t\n'])('notBlank rejects %j', (value) => {
      expect(new ValidationSet().notBlank('name', value).issues).toEqual([
        { field: 'name', code: ValidationCodes.NOT_BLANK, params: {} },
      ]);
    });

    it('notBlank accepts text surrounded by whitespace', () => {
      expect(new ValidationSet().notBlank('name', ' Ada ').isValid).toBe(true);
    });
  });

  describe('range rules (ValidationExtensionsTests)', () => {
    it('greaterThan', () => {
      expect(new ValidationSet().greaterThan('n', 1, 2).issues).toEqual([
        { field: 'n', code: ValidationCodes.GREATER_THAN, params: { start: 2 } },
      ]);
      expect(new ValidationSet().greaterThan('n', 2, 2).isValid).toBe(false);
      expect(new ValidationSet().greaterThan('n', 2, 1).isValid).toBe(true);
    });

    it('greaterOrEqualTo', () => {
      expect(codesOf(new ValidationSet().greaterOrEqualTo('n', 1, 2))).toEqual([
        ValidationCodes.GREATER_OR_EQUAL_TO,
      ]);
      expect(
        new ValidationSet().greaterOrEqualTo('n', 2, 1).greaterOrEqualTo('n', 2, 2).isValid,
      ).toBe(true);
    });

    it('lessThan', () => {
      expect(new ValidationSet().lessThan('n', 2, 1).issues).toEqual([
        { field: 'n', code: ValidationCodes.LESS_THAN, params: { end: 1 } },
      ]);
      expect(new ValidationSet().lessThan('n', 2, 2).isValid).toBe(false);
      expect(new ValidationSet().lessThan('n', 1, 2).isValid).toBe(true);
    });

    it('lessOrEqualTo', () => {
      expect(codesOf(new ValidationSet().lessOrEqualTo('n', 2, 1))).toEqual([
        ValidationCodes.LESS_OR_EQUAL_TO,
      ]);
      expect(new ValidationSet().lessOrEqualTo('n', 1, 2).lessOrEqualTo('n', 2, 2).isValid).toBe(
        true,
      );
    });

    it('between is inclusive on both bounds', () => {
      const failing = new ValidationSet().between('n', 0, 1, 2).between('n', 3, 1, 2);
      const passing = new ValidationSet().between('n', 1, 0, 2).between('n', 2, 1, 2);

      expect(failing.issues).toEqual([
        { field: 'n', code: ValidationCodes.BETWEEN, params: { start: 1, end: 2 } },
        { field: 'n', code: ValidationCodes.BETWEEN, params: { start: 1, end: 2 } },
      ]);
      expect(passing.isValid).toBe(true);
    });

    it('compares bigints and dates, and reports dates as ISO strings', () => {
      const start = new Date('2026-01-01T00:00:00.000Z');
      const end = new Date('2026-12-31T23:59:59.999Z');

      expect(new ValidationSet().between('n', 5n, 1n, 10n).isValid).toBe(true);
      expect(
        new ValidationSet().between('d', new Date('2026-06-01T00:00:00Z'), start, end).isValid,
      ).toBe(true);
      expect(
        new ValidationSet().between('d', new Date('2027-01-01T00:00:00Z'), start, end).issues[0]
          ?.params,
      ).toEqual({ start: '2026-01-01T00:00:00.000Z', end: '2026-12-31T23:59:59.999Z' });
      expect(new ValidationSet().greaterThan('n', 1n, 2n).issues[0]?.params).toEqual({
        start: '2',
      });
    });

    it('fails on values without order: NaN and invalid dates', () => {
      const set = new ValidationSet()
        .between('a', Number.NaN, 0, 1)
        .greaterThan('b', Number.NaN, 0)
        .lessOrEqualTo('c', new Date(Number.NaN), new Date());

      expect(set.issues.map((issue) => issue.field)).toEqual(['a', 'b', 'c']);
    });

    it('lengthBetween is inclusive', () => {
      const failing = new ValidationSet()
        .lengthBetween('s', 'a', 2, 3)
        .lengthBetween('s', 'abcd', 1, 3);
      const passing = new ValidationSet()
        .lengthBetween('s', 'ab', 1, 3)
        .lengthBetween('s', 'abc', 2, 3);

      expect(failing.issues).toEqual([
        { field: 's', code: ValidationCodes.LENGTH_BETWEEN, params: { start: 2, end: 3 } },
        { field: 's', code: ValidationCodes.LENGTH_BETWEEN, params: { start: 1, end: 3 } },
      ]);
      expect(passing.isValid).toBe(true);
    });

    it('lengthBetween counts Unicode code points, not UTF-16 units', () => {
      expect(new ValidationSet().lengthBetween('name', 'Zoë😀', 4, 4).isValid).toBe(true);
    });
  });

  describe('set and format rules', () => {
    it('oneOf replaces the enum checks (AddIsDefined / AddIsParsed)', () => {
      enum Status {
        Active = 'ACTIVE',
        Suspended = 'SUSPENDED',
      }
      const allowed = Object.values(Status);

      expect(new ValidationSet().oneOf('status', Status.Active, allowed).isValid).toBe(true);
      expect(new ValidationSet().oneOf<string>('status', 'RETIRED', allowed).issues).toEqual([
        {
          field: 'status',
          code: ValidationCodes.ONE_OF,
          params: { allowed: ['ACTIVE', 'SUSPENDED'] },
        },
      ]);
    });

    it('matches names the expected format without exposing the regular expression', () => {
      expect(new ValidationSet().matches('code', 'ab!', /^[A-Z]+$/, 'UPPERCASE').issues).toEqual([
        { field: 'code', code: ValidationCodes.MATCHES, params: { pattern: 'UPPERCASE' } },
      ]);
      expect(new ValidationSet().matches('code', 'AB', /^[A-Z]+$/, 'UPPERCASE').isValid).toBe(true);
    });

    it('matches is not affected by the lastIndex of global regular expressions', () => {
      const pattern = /^A$/g;

      expect(
        new ValidationSet().matches('a', 'A', pattern, 'A').matches('b', 'A', pattern, 'A').isValid,
      ).toBe(true);
    });
  });

  describe('check (AddValidation)', () => {
    it('adds an issue only when the condition is false', () => {
      const set = new ValidationSet()
        .check('a', true, 'NEVER')
        .check('b', false, 'INSUFFICIENT_BALANCE', { minimum: 0 });

      expect(set.issues).toEqual([
        { field: 'b', code: 'INSUFFICIENT_BALANCE', params: { minimum: 0 } },
      ]);
    });
  });

  describe('missing values', () => {
    it('are reported once, by the presence rule only', () => {
      const set = new ValidationSet()
        .notBlank('name', undefined)
        .lengthBetween('name', undefined, 1, 10)
        .matches('name', undefined, /x/, 'X')
        .oneOf('status', undefined, ['A'])
        .between('age', null, 1, 2)
        .greaterThan('age', null, 1)
        .lessThan('age', undefined, 1);

      expect(codesOf(set)).toEqual([ValidationCodes.NOT_BLANK]);
    });
  });

  describe('ifChanged (IfChangedTests)', () => {
    const alwaysFails = (set: ValidationSet) => set.check('field', false, 'RULE_APPLIED');

    it('does not apply the rules when the value is unchanged', () => {
      expect(new ValidationSet().ifChanged('same', 'same', alwaysFails).isValid).toBe(true);
    });

    it('applies the rules when the value changes', () => {
      expect(new ValidationSet().ifChanged('before', 'after', alwaysFails).issues).toHaveLength(1);
    });

    it('applies the rules when null becomes a value', () => {
      expect(
        new ValidationSet().ifChanged<string | null>(null, 'new', alwaysFails).issues,
      ).toHaveLength(1);
    });

    it('compares dates by instant, not by reference', () => {
      const unchanged = new ValidationSet().ifChanged(
        new Date('2026-12-06T00:00:00Z'),
        new Date('2026-12-06T00:00:00Z'),
        alwaysFails,
      );

      expect(unchanged.isValid).toBe(true);
    });

    it('accepts a custom equality', () => {
      const caseInsensitive = (previous: string, candidate: string) =>
        previous.toLowerCase() === candidate.toLowerCase();

      expect(
        new ValidationSet().ifChanged('ADA', 'ada', alwaysFails, caseInsensitive).isValid,
      ).toBe(true);
    });
  });
});

function captureValidationError(action: () => void): DomainValidationError {
  try {
    action();
  } catch (error) {
    if (error instanceof DomainValidationError) return error;
    throw error;
  }
  throw new Error('Expected a DomainValidationError to be thrown.');
}
