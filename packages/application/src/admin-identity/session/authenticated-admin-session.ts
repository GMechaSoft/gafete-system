import type { AdministrativeActor } from '../../authorization/administrative-actor.js';

/** The session behind a request, already checked. Built only by the server (ADR-015). */
export interface AuthenticatedAdminSession {
  readonly sessionId: string;
  /** With the account's current role, not the one it had when it signed in. */
  readonly actor: AdministrativeActor;
  readonly username: string;
  readonly passkeyVerifiedAt: Date;
}
