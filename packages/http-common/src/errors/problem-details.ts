import type { ValidationIssue } from '@core/application';

export const PROBLEM_JSON_CONTENT_TYPE = 'application/problem+json';

/** Error body returned by both APIs (RFC 9457 + `code`, `errors`, `correlationId`; ADR-008). */
export interface ProblemDetails {
  readonly type: string;
  readonly title: string;
  readonly status: number;
  readonly code: string;
  readonly errors?: readonly ValidationIssue[];
  readonly correlationId: string;
}
