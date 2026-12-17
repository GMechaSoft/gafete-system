import type { Collaborator } from './collaborator.js';

/** Stores collaborators (ADR-003: PostgreSQL is the source of truth for master data). */
export interface CollaboratorRepository {
  /**
   * Stores a new collaborator in the current unit of work.
   *
   * @throws {ConflictError} with `CollaboratorErrorCodes.USERNAME_TAKEN`,
   * `CORPORATE_EMAIL_TAKEN` or `EMPLOYEE_NUMBER_TAKEN` when another collaborator already has
   * that value.
   */
  add(collaborator: Collaborator): Promise<void>;

  findById(id: string): Promise<Collaborator | null>;
}

export const COLLABORATOR_REPOSITORY = Symbol('CollaboratorRepository');
