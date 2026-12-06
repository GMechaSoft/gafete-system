/**
 * Codes produced by the built-in `ValidationSet` rules (ADR-006). They replace the
 * resource messages of the finance-app SDK: the edge translates code + params.
 */
export const ValidationCodes = {
  NOT_NULL: 'NOT_NULL',
  NOT_EMPTY: 'NOT_EMPTY',
  NOT_BLANK: 'NOT_BLANK',
  GREATER_THAN: 'GREATER_THAN',
  GREATER_OR_EQUAL_TO: 'GREATER_OR_EQUAL_TO',
  LESS_THAN: 'LESS_THAN',
  LESS_OR_EQUAL_TO: 'LESS_OR_EQUAL_TO',
  BETWEEN: 'BETWEEN',
  LENGTH_BETWEEN: 'LENGTH_BETWEEN',
  ONE_OF: 'ONE_OF',
  MATCHES: 'MATCHES',
} as const;

export type ValidationCode = (typeof ValidationCodes)[keyof typeof ValidationCodes];

/** JSON-serializable value carried in a validation issue's parameters. */
export type ValidationParamValue = string | number | boolean | readonly (string | number)[];

/** Parameters of a validation issue, e.g. `{ min: 1, max: 120 }`. */
export type ValidationParams = Readonly<Record<string, ValidationParamValue>>;

/**
 * A single validation failure: which field, which rule, and the rule's parameters.
 * It carries no formatted message: the edge translates `code` + `params` (ADR-006).
 * Port of finance-app's `ValidationError`, renamed so it is not mistaken for an `Error`.
 */
export interface ValidationIssue {
  readonly field: string;
  readonly code: string;
  readonly params: ValidationParams;
}
