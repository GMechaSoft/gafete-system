import {
  ADMIN_SESSION_POLICY,
  CLOCK,
  isRecentPasskeyVerification,
  UnauthorizedError,
  type AdminSessionPolicy,
  type Clock,
} from '@core/domain';
import { Inject, Injectable } from '@nestjs/common';
import { AdminSessionErrorCodes } from '../admin-identity-errors.js';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';

/**
 * Handlers of sensitive actions call it first, next to the permission check: a stolen cookie
 * is not enough for them (ADR-015 §4).
 */
@Injectable()
export class RecentPasskeyGate {
  constructor(
    @Inject(ADMIN_SESSION_POLICY) private readonly policy: AdminSessionPolicy,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** @throws {UnauthorizedError} with `REAUTHENTICATION_REQUIRED` (CA-56). */
  assertRecentlyVerified({ passkeyVerifiedAt }: AuthenticatedAdminSession): void {
    if (!isRecentPasskeyVerification(passkeyVerifiedAt, this.policy, this.clock)) {
      throw new UnauthorizedError(
        AdminSessionErrorCodes.REAUTHENTICATION_REQUIRED,
        'This action needs a recent passkey verification.',
      );
    }
  }
}
