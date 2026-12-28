import type { TextRule } from '../validation/text-rules.js';

/**
 * Limits of the identifiers of any account, collaborator or administrative (ADR-021 §1).
 * Lengths count Unicode code points, like PostgreSQL's `varchar(n)`.
 */
export const AccountIdentifierLimits = {
  USERNAME_MIN_LENGTH: 3,
  USERNAME_MAX_LENGTH: 32,
  /** The longest address SMTP accepts (RFC 5321). */
  EMAIL_MAX_LENGTH: 254,
} as const;

/** Formats checked after normalization, in lower case. Neither pattern can backtrack. */
export const AccountIdentifierFormats = {
  /** Lower-case ASCII letters and digits, optionally joined by single `.`, `-` or `_`. */
  USERNAME: /^[a-z0-9]+(?:[._-][a-z0-9]+)*$/,
  /** `local@domain.tld` without spaces; a shape check, not a full RFC 5322 parser. */
  EMAIL: /^[^\s@]+@[^\s@.]+(?:\.[^\s@.]+)+$/,
} as const;

export const USERNAME_RULE: TextRule = {
  minLength: AccountIdentifierLimits.USERNAME_MIN_LENGTH,
  maxLength: AccountIdentifierLimits.USERNAME_MAX_LENGTH,
  format: { pattern: AccountIdentifierFormats.USERNAME, name: 'USERNAME' },
};

export const EMAIL_RULE: TextRule = {
  maxLength: AccountIdentifierLimits.EMAIL_MAX_LENGTH,
  format: { pattern: AccountIdentifierFormats.EMAIL, name: 'EMAIL' },
};
