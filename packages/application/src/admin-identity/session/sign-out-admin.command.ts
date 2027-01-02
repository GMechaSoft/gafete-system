import { Command } from '@nestjs/cqrs';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';

/** Closes the current session, or every session of its user (ADR-015 §5). */
export class SignOutAdminCommand extends Command<void> {
  constructor(
    readonly session: AuthenticatedAdminSession,
    readonly scope: 'CURRENT' | 'ALL',
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
