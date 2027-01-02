import { Command } from '@nestjs/cqrs';
import type { AuthenticatedAdminSession } from './authenticated-admin-session.js';
import type { PasskeyPromptAnswer, PasskeyPromptDto } from './passkey-prompt.js';

/** Asks the user for one more passkey (CA-37). Sensitive: it opens a new way in. */
export class StartPasskeyAdditionCommand extends Command<PasskeyPromptDto> {
  constructor(readonly session: AuthenticatedAdminSession) {
    super();
  }
}

export class CompletePasskeyAdditionCommand extends Command<void> {
  constructor(
    readonly session: AuthenticatedAdminSession,
    readonly answer: PasskeyPromptAnswer,
    readonly ipAddress: string | undefined,
  ) {
    super();
  }
}
