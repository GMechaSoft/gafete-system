import {
  hasPermission,
  type AdministrativePermission,
  type AdministrativeRole,
} from '@core/domain';
import { ForbiddenError } from '../sdk/errors/application-errors.js';

/**
 * The admin web user who sends an admin command (ADR-021 §4). The HTTP layer builds it from
 * the server-side session (ADR-015), never from the request body.
 */
export interface AdministrativeActor {
  readonly userId: string;
  readonly role: AdministrativeRole;
}

/**
 * Checks the role against the RF-11 permission table. Handlers call it first, so a denied
 * command changes nothing.
 *
 * @throws {ForbiddenError} when the actor's role does not grant the permission (HTTP 403).
 */
export function assertAdministrativePermission(
  actor: AdministrativeActor,
  permission: AdministrativePermission,
): void {
  if (!hasPermission(actor.role, permission)) {
    throw new ForbiddenError('FORBIDDEN', `Role ${actor.role} lacks permission ${permission}.`);
  }
}
