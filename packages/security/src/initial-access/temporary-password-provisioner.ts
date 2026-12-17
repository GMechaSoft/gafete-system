import type {
  InitialAccessProvisioner,
  IssuedInitialAccess,
  PasswordHasher,
} from '@core/application';
import { generateRandomPassword } from '../sdk/passwords/generate-random-password.js';

/**
 * Current `InitialAccessProvisioner` adapter (ADR-012 §2): a random password per account,
 * hashed with the given hasher. The plain text only travels in the result, to the creator of
 * the account.
 */
export class TemporaryPasswordProvisioner implements InitialAccessProvisioner {
  constructor(
    private readonly passwordHasher: PasswordHasher,
    private readonly generatePassword: () => string = generateRandomPassword,
  ) {}

  async issue(): Promise<IssuedInitialAccess> {
    const temporaryPassword = this.generatePassword();
    return {
      passwordHash: await this.passwordHasher.hash(temporaryPassword),
      result: { kind: 'TEMPORARY_PASSWORD', temporaryPassword },
    };
  }
}
