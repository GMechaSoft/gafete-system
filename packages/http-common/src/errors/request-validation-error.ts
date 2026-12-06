import type { ValidationIssue } from '@core/application';
import type { ValidationError as ClassValidatorError } from 'class-validator';

/**
 * The request body, query or params failed edge validation (HTTP 400). Raised by the
 * global validation pipe; carries issues in the same `{ field, code, params }` shape
 * as `DomainValidationError`, so clients handle both alike (ADR-006).
 */
export class RequestValidationError extends Error {
  static readonly CODE = 'REQUEST_VALIDATION_FAILED';

  readonly code = RequestValidationError.CODE;
  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[]) {
    super(`Request validation failed with ${issues.length} issue(s).`);
    this.name = 'RequestValidationError';
    this.issues = Object.freeze([...issues]);
  }

  /**
   * Flattens class-validator errors into issues. Nested fields use dotted paths
   * (`address.street`) and constraint names become codes (`maxLength` → `MAX_LENGTH`).
   * Messages and rejected values are dropped: they may echo user input or secrets.
   */
  static fromClassValidator(errors: readonly ClassValidatorError[]): RequestValidationError {
    return new RequestValidationError(flatten(errors, ''));
  }
}

function flatten(errors: readonly ClassValidatorError[], parentPath: string): ValidationIssue[] {
  return errors.flatMap((error) => {
    const field = parentPath ? `${parentPath}.${error.property}` : error.property;
    const own = Object.keys(error.constraints ?? {}).map((constraint) => ({
      field,
      code: toConstantCase(constraint),
      params: {},
    }));
    return [...own, ...flatten(error.children ?? [], field)];
  });
}

function toConstantCase(name: string): string {
  return name
    .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
    .replace(/[^A-Za-z0-9]+/g, '_')
    .toUpperCase();
}
