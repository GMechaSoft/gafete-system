/**
 * Returns the name of the unique constraint a failed write violated, or `undefined` for any
 * other error (ADR-022 §2). Driver errors differ per engine, so each engine package supplies
 * its own reader and the repositories here stay engine-agnostic.
 */
export type UniqueViolationReader = (error: unknown) => string | undefined;
