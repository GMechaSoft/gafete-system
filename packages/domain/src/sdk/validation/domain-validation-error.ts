import { DomainError } from '../errors/domain-error.js';
import type { ValidationIssue } from './validation-issue.js';

/**
 * One or more domain invariants failed (HTTP 400). Carries every accumulated issue.
 * Port of finance-app's `ValidationSetException`.
 *
 * `code` identifies the operation that failed (e.g. `COLLABORATOR_INVALID_FOR_CREATE`),
 * replacing the set-level error message of the original SDK.
 */
export class DomainValidationError extends DomainError {
  static readonly DEFAULT_CODE = 'VALIDATION_FAILED';

  readonly issues: readonly ValidationIssue[];

  constructor(issues: readonly ValidationIssue[], code = DomainValidationError.DEFAULT_CODE) {
    super(code, `Domain validation failed with ${issues.length} issue(s).`);
    this.issues = Object.freeze([...issues]);
  }
}
