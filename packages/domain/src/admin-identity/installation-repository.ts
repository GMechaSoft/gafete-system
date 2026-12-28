/** The single record of this installation, which serializes the setup wizard (ADR-014 §6). */
export interface InstallationRepository {
  /**
   * Marks the setup as completed in the current unit of work. Of two concurrent wizards only
   * one gets through: the other waits for the first transaction and then fails.
   *
   * @throws {ConflictError} with `AdminIdentityErrorCodes.SETUP_ALREADY_COMPLETED`.
   */
  completeSetup(completedAt: Date): Promise<void>;
}

export const INSTALLATION_REPOSITORY = Symbol('InstallationRepository');
