import type { ValidationSet } from './validation-set.js';

/** Length and format of a mandatory text field, checked after normalization. */
export interface TextRule {
  readonly minLength?: number;
  readonly maxLength: number;
  readonly format?: { readonly pattern: RegExp; readonly name: string };
}

/** Unicode NFC, trimmed, with every run of whitespace collapsed to one space. */
export function normalizeText(value: string): string {
  return value.normalize('NFC').trim().replace(/\s+/gu, ' ');
}

/** A missing value reports `NOT_BLANK` only; a present one is checked for length and format. */
export function checkText(
  validation: ValidationSet,
  field: string,
  value: string,
  rule: TextRule,
): void {
  if (value.length === 0) {
    validation.notBlank(field, value);
    return;
  }
  validation.lengthBetween(field, value, rule.minLength ?? 1, rule.maxLength);
  if (rule.format) validation.matches(field, value, rule.format.pattern, rule.format.name);
}
