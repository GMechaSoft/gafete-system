import { ADMIN_USER_REPOSITORY, type AdminUserRepository } from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import { ID_GENERATOR, type IdGenerator } from '../../sdk/ports/id-generator.js';
import {
  PASSKEY_CEREMONY_STORE,
  PASSKEY_CEREMONY_TTL_SECONDS,
  type PasskeyCeremonyStore,
} from '../ports/passkey-ceremony-store.js';
import { PASSKEY_VERIFIER, type PasskeyVerifier } from '../ports/passkey-verifier.js';
import { StartPasskeyAdditionCommand } from './passkey-addition.commands.js';
import type { PasskeyPromptDto } from './passkey-prompt.js';
import { RecentPasskeyGate } from './recent-passkey-gate.js';

@CommandHandler(StartPasskeyAdditionCommand)
export class StartPasskeyAdditionHandler implements ICommandHandler<StartPasskeyAdditionCommand> {
  constructor(
    @Inject(RecentPasskeyGate) private readonly recentPasskey: RecentPasskeyGate,
    @Inject(ADMIN_USER_REPOSITORY) private readonly adminUsers: AdminUserRepository,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute({ session }: StartPasskeyAdditionCommand): Promise<PasskeyPromptDto> {
    this.recentPasskey.assertRecentlyVerified(session);
    const account = await this.adminUsers.findById(session.actor.userId);
    const { challenge, options } = await this.passkeys.createRegistration(
      { userId: session.actor.userId, username: session.username },
      account?.passkeys ?? [],
    );
    const ceremonyId = this.ids.newId();
    await this.ceremonies.save(
      'PASSKEY_ADDITION',
      ceremonyId,
      { challenge, sessionId: session.sessionId },
      PASSKEY_CEREMONY_TTL_SECONDS,
    );
    return { ceremonyId, passkeyOptions: options };
  }
}
