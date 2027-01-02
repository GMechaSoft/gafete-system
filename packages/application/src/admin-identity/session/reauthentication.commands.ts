import { Command } from '@nestjs/cqrs';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';
import type { PasskeyPromptAnswer, PasskeyPromptDto } from './passkey-prompt.js';

/** Asks for the passkey again before a sensitive action (CA-56). */
export class StartReauthenticationCommand extends Command<PasskeyPromptDto> {
  constructor(readonly session: AuthenticatedAdminSession) {
    super();
  }
}

/** Renews the time in which the session may do sensitive actions. */
export class CompleteReauthenticationCommand extends Command<void> {
  constructor(
    readonly session: AuthenticatedAdminSession,
    readonly answer: PasskeyPromptAnswer,
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
