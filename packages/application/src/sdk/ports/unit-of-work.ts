/**
 * Transaction boundary owned by the application layer (ADR-009 §6).
 *
 * Handlers wrap their writes in `run`; repositories used inside the callback join
 * the same transaction. The domain decides, but never opens or commits.
 */
export interface UnitOfWork {
  run<TResult>(work: () => Promise<TResult>): Promise<TResult>;
}

export const UNIT_OF_WORK = Symbol('UnitOfWork');
