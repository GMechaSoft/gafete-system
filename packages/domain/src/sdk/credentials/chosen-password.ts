import type { ValidationSet } from '../validation/validation-set.js';

/** Limits of a password chosen by its user (ADR-023 §1), in Unicode code points. */
export const ChosenPasswordLimits = {
  MIN_LENGTH: 12,
  MAX_LENGTH: 128,
} as const;

/** Validation code of a password found in the list of common passwords. */
export const COMMON_PASSWORD_CODE = 'COMMON_PASSWORD';

/**
 * Checks a password chosen by its user (ADR-023 §1): length and not a common one, without
 * composition rules. Generated passwords do not go through here (ADR-012).
 *
 * It is measured in Unicode NFKC, the form that is hashed (ADR-018 §1), and never trimmed.
 */
export function checkChosenPassword(
  validation: ValidationSet,
  field: string,
  password: string,
  isCommonPassword: (password: string) => boolean,
): void {
  if (password.trim().length === 0) {
    validation.notBlank(field, password);
    return;
  }
  const { MIN_LENGTH, MAX_LENGTH } = ChosenPasswordLimits;
  validation
    .lengthBetween(field, password.normalize('NFKC'), MIN_LENGTH, MAX_LENGTH)
    .check(field, !isCommonPassword(password), COMMON_PASSWORD_CODE);
}
