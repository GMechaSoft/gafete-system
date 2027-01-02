import { AdminUser } from '@core/domain';
import { Inject } from '@nestjs/common';
import { CommandHandler, type ICommandHandler } from '@nestjs/cqrs';
import {
  COMMON_PASSWORD_CHECKER,
  type CommonPasswordChecker,
} from '../../sdk/ports/common-password-checker.js';
import { ID_GENERATOR, type IdGenerator } from '../../sdk/ports/id-generator.js';
import {
  PASSKEY_CEREMONY_STORE,
  PASSKEY_CEREMONY_TTL_SECONDS,
  type PasskeyCeremonyStore,
} from '../ports/passkey-ceremony-store.js';
import { PASSKEY_VERIFIER, type PasskeyVerifier } from '../ports/passkey-verifier.js';
import { SetupGate } from './setup-gate.js';
import {
  StartFirstAdministratorSetupCommand,
  type PasskeyRegistrationDto,
} from './start-first-administrator-setup.command.js';

@CommandHandler(StartFirstAdministratorSetupCommand)
export class StartFirstAdministratorSetupHandler implements ICommandHandler<StartFirstAdministratorSetupCommand> {
  constructor(
    @Inject(SetupGate) private readonly gate: SetupGate,
    @Inject(COMMON_PASSWORD_CHECKER) private readonly commonPasswords: CommonPasswordChecker,
    @Inject(PASSKEY_VERIFIER) private readonly passkeys: PasskeyVerifier,
    @Inject(PASSKEY_CEREMONY_STORE) private readonly ceremonies: PasskeyCeremonyStore,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
  ) {}

  async execute({ input }: StartFirstAdministratorSetupCommand): Promise<PasskeyRegistrationDto> {
    await this.gate.assertMayEnter(input.serverCode);
    const { username } = AdminUser.checkRegistration(input, input.password, (password) =>
      this.commonPasswords.isCommon(password),
    );

    const userId = this.ids.newId();
    const registrationId = this.ids.newId();
    const { challenge, options } = await this.passkeys.createRegistration({ userId, username });
    await this.ceremonies.save(
      'SETUP',
      registrationId,
      { challenge, userId, username },
      PASSKEY_CEREMONY_TTL_SECONDS,
    );
    return { registrationId, passkeyOptions: options };
  }
}
