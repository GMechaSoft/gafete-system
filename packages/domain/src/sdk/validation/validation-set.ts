import { DomainValidationError } from './domain-validation-error.js';
import {
  ValidationCodes,
  type ValidationIssue,
  type ValidationParamValue,
  type ValidationParams,
} from './validation-issue.js';

type Nullable<TValue> = TValue | null | undefined;

/** Values the range rules can compare (the `IComparable<T>` structs of the original SDK). */
export type Comparable = number | bigint | Date;

/**
 * Accumulates validation issues with fluent rules and throws them all at once (ADR-006).
 *
 * Port of finance-app's `ValidationSet` + `ValidationSetExtensions`, with these changes:
 * - each issue is `{ field, code, params }` instead of a formatted message;
 * - the set-level error message becomes an error `code`;
 * - presence is checked by `notNull` / `notEmpty` / `notBlank`; every other rule skips
 *   `null`/`undefined`, so a missing field reports one issue instead of several;
 * - comparisons fail on `NaN` and invalid dates, which have no order.
 *
 * | finance-app                            | gafete-system      |
 * | -------------------------------------- | ------------------ |
 * | `AddIsNotNullValidation`               | `notNull`          |
 * | `AddIsNotEmptyValidation`              | `notEmpty`         |
 * | `AddIsNotEmptyOrWhiteSpaceValidation`  | `notBlank`         |
 * | `AddGreaterThanValidation`             | `greaterThan`      |
 * | `AddGreaterOrEqualToValidation`        | `greaterOrEqualTo` |
 * | `AddLessThanValidation`                | `lessThan`         |
 * | `AddLessOrEqualToValidation`           | `lessOrEqualTo`    |
 * | `AddBetweenValidation`                 | `between`          |
 * | `AddLengthBetweenValidation`           | `lengthBetween`    |
 * | `AddIsDefinedValidation` / `AddIsParsedValidation` | `oneOf` |
 * | `AddValidation`                        | `check`            |
 * | `IfChanged`                            | `ifChanged`        |
 * | `AddError` / `ValidateAndThrow`        | `addError` / `throwIfInvalid` |
 * | —                                      | `matches` (ADR-006) |
 *
 * `AddIsNotDefaultValidation` has no equivalent: TypeScript has no `default(T)`; use
 * `notNull` or `notBlank` for identifiers.
 *
 * @example
 * new ValidationSet('COLLABORATOR_INVALID_FOR_CREATE')
 *   .notBlank('name', name)
 *   .lengthBetween('name', name, 1, CollaboratorLimits.NAME_MAX_LENGTH)
 *   .throwIfInvalid();
 */
export class ValidationSet {
  readonly #issues: ValidationIssue[] = [];
  #errorCode: string;

  /** @param errorCode code of the `DomainValidationError` thrown by `throwIfInvalid`. */
  constructor(errorCode: string = DomainValidationError.DEFAULT_CODE) {
    this.#errorCode = errorCode;
  }

  get errorCode(): string {
    return this.#errorCode;
  }

  get isValid(): boolean {
    return this.#issues.length === 0;
  }

  get issues(): readonly ValidationIssue[] {
    return [...this.#issues];
  }

  setErrorCode(errorCode: string): this {
    this.#errorCode = errorCode;
    return this;
  }

  addError(field: string, code: string, params: ValidationParams = {}): this {
    this.#issues.push({ field, code, params });
    return this;
  }

  /** Records an issue with a custom code when `condition` is false. */
  check(field: string, condition: boolean, code: string, params: ValidationParams = {}): this {
    return condition ? this : this.addError(field, code, params);
  }

  // --- Presence ---------------------------------------------------------------

  /** Fails when the value is `null` or `undefined`. */
  notNull(field: string, value: unknown): this {
    return this.check(field, value != null, ValidationCodes.NOT_NULL);
  }

  /** Fails when the string is missing or empty. */
  notEmpty(field: string, value: Nullable<string>): this {
    return this.check(field, value != null && value.length > 0, ValidationCodes.NOT_EMPTY);
  }

  /** Fails when the string is missing, empty or whitespace only. */
  notBlank(field: string, value: Nullable<string>): this {
    return this.check(field, value != null && value.trim().length > 0, ValidationCodes.NOT_BLANK);
  }

  // --- Ranges (inclusive bounds where the name says so) ------------------------

  greaterThan<TComparable extends Comparable>(
    field: string,
    value: Nullable<TComparable>,
    start: TComparable,
  ): this {
    if (value == null) return this;
    return this.check(field, ordinal(value) > ordinal(start), ValidationCodes.GREATER_THAN, {
      start: toParam(start),
    });
  }

  greaterOrEqualTo<TComparable extends Comparable>(
    field: string,
    value: Nullable<TComparable>,
    start: TComparable,
  ): this {
    if (value == null) return this;
    return this.check(
      field,
      ordinal(value) >= ordinal(start),
      ValidationCodes.GREATER_OR_EQUAL_TO,
      { start: toParam(start) },
    );
  }

  lessThan<TComparable extends Comparable>(
    field: string,
    value: Nullable<TComparable>,
    end: TComparable,
  ): this {
    if (value == null) return this;
    return this.check(field, ordinal(value) < ordinal(end), ValidationCodes.LESS_THAN, {
      end: toParam(end),
    });
  }

  lessOrEqualTo<TComparable extends Comparable>(
    field: string,
    value: Nullable<TComparable>,
    end: TComparable,
  ): this {
    if (value == null) return this;
    return this.check(field, ordinal(value) <= ordinal(end), ValidationCodes.LESS_OR_EQUAL_TO, {
      end: toParam(end),
    });
  }

  /** Fails when the value is outside [start, end]. */
  between<TComparable extends Comparable>(
    field: string,
    value: Nullable<TComparable>,
    start: TComparable,
    end: TComparable,
  ): this {
    if (value == null) return this;
    const position = ordinal(value);
    return this.check(
      field,
      position >= ordinal(start) && position <= ordinal(end),
      ValidationCodes.BETWEEN,
      { start: toParam(start), end: toParam(end) },
    );
  }

  /** Fails when the length, counted in Unicode code points, is outside [start, end]. */
  lengthBetween(field: string, value: Nullable<string>, start: number, end: number): this {
    if (value == null) return this;
    const length = codePointLength(value);
    return this.check(field, length >= start && length <= end, ValidationCodes.LENGTH_BETWEEN, {
      start,
      end,
    });
  }

  // --- Sets and formats --------------------------------------------------------

  /**
   * Fails when the value is not one of the allowed values. Replaces the enum checks of
   * the original SDK: pass `Object.values(SomeEnum)` or a union's constant array.
   */
  oneOf<TOption extends string | number>(
    field: string,
    value: Nullable<TOption>,
    allowed: readonly TOption[],
  ): this {
    if (value == null) return this;
    return this.check(field, allowed.includes(value), ValidationCodes.ONE_OF, { allowed });
  }

  /**
   * Fails when the value does not match the pattern. `patternName` identifies the
   * expected format to clients without leaking the regular expression.
   */
  matches(field: string, value: Nullable<string>, pattern: RegExp, patternName: string): this {
    if (value == null) return this;
    pattern.lastIndex = 0;
    return this.check(field, pattern.test(value), ValidationCodes.MATCHES, {
      pattern: patternName,
    });
  }

  // --- Composition -------------------------------------------------------------

  /**
   * Applies `rules` only when the new value differs from the current one, so unchanged
   * data is not validated again on updates. Dates are compared by instant, like the
   * value equality of the original SDK.
   */
  ifChanged<TValue>(
    current: TValue,
    next: TValue,
    rules: (set: this) => unknown,
    equals: (previous: TValue, candidate: TValue) => boolean = sameValue,
  ): this {
    if (!equals(current, next)) rules(this);
    return this;
  }

  /** @throws {DomainValidationError} with every accumulated issue when any rule failed. */
  throwIfInvalid(): void {
    if (!this.isValid) throw new DomainValidationError(this.#issues, this.#errorCode);
  }
}

/**
 * Length in Unicode code points, the unit PostgreSQL uses for `varchar(n)`, so a value
 * accepted here also fits its column. Grapheme clusters (e.g. family emojis) count as
 * several code points on purpose.
 */
function codePointLength(value: string): number {
  let length = 0;
  for (const _codePoint of value) length += 1;
  return length;
}

function ordinal(value: Comparable): number | bigint {
  return value instanceof Date ? value.getTime() : value;
}

function toParam(value: Comparable): ValidationParamValue {
  if (value instanceof Date) {
    return Number.isNaN(value.getTime()) ? 'Invalid Date' : value.toISOString();
  }
  return typeof value === 'bigint' ? value.toString() : value;
}

function sameValue<TValue>(previous: TValue, candidate: TValue): boolean {
  if (previous instanceof Date && candidate instanceof Date) {
    return previous.getTime() === candidate.getTime();
  }
  return Object.is(previous, candidate);
}
