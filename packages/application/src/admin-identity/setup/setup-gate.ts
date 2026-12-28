import {
  ADMIN_USER_REPOSITORY,
  AdminIdentityErrorCodes,
  ConflictError,
  NotFoundError,
  type AdminUserRepository,
} from '@core/domain';
import { Inject, Injectable } from '@nestjs/common';
import { ForbiddenError } from '../../sdk/errors/application-errors.js';
import { SetupErrorCodes } from '../admin-identity-errors.js';
import { SERVER_CODE_VERIFIER, type ServerCodeVerifier } from '../ports/server-code-verifier.js';

/** Decides whether the setup wizard exists and who may use it (ADR-014 §1–2). */
@Injectable()
export class SetupGate {
  constructor(
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(SERVER_CODE_VERIFIER) private readonly serverCode: ServerCodeVerifier,
  ) {}

  /** The wizard exists while the server has a code and there is no Administrator. */
  async isOpen(): Promise<boolean> {
    return this.serverCode.isConfigured && !(await this.adminUsers.existsAdministrator());
  }

  /**
   * @throws {NotFoundError} when the server has no code.
   * @throws {ConflictError} when an Administrator already exists (CA-35).
   * @throws {ForbiddenError} when the code is wrong (CA-36).
   */
  async assertMayEnter(serverCode: string): Promise<void> {
    if (!this.serverCode.isConfigured) {
      throw new NotFoundError(SetupErrorCodes.UNAVAILABLE, 'The server has no server code.');
    }
    if (await this.adminUsers.existsAdministrator()) {
      throw new ConflictError(
        AdminIdentityErrorCodes.SETUP_ALREADY_COMPLETED,
        'An Administrator already exists.',
      );
    }
    if (!this.serverCode.matches(serverCode)) {
      throw new ForbiddenError(SetupErrorCodes.SERVER_CODE_REJECTED, 'Wrong server code.');
    }
  }
}
