import { Command } from '@nestjs/cqrs';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';

/** Finds the session of a request and notes that it is in use (CA-55). */
export class AuthenticateAdminSessionCommand extends Command<AuthenticatedAdminSession> {
  constructor(readonly sessionToken: string) {
    super();
  }
}
