import { IsNotBlank } from '@adapters/http-common';
import { AccountIdentifierLimits, ChosenPasswordLimits } from '@core/application';
import { ApiProperty } from '@nestjs/swagger';
import { IsEmail, IsObject, IsUUID, MaxLength } from 'class-validator';

/** The server code has no format yet (ADR-014 §7); this only bounds the input. */
const SERVER_CODE_MAX_LENGTH = 512;
/** `MaxLength` counts UTF-16 units and the policy code points, which take up to two. */
const PASSWORD_MAX_UNITS = ChosenPasswordLimits.MAX_LENGTH * 2;

export class SetupStatusResponse {
  @ApiProperty({ description: 'Whether the first-Administrator wizard can be used.' })
  available!: boolean;
}

/** Data the wizard asks for. The domain applies the full rules and reports them together. */
export class StartFirstAdministratorRequest {
  @ApiProperty({ maxLength: SERVER_CODE_MAX_LENGTH })
  @IsNotBlank()
  @MaxLength(SERVER_CODE_MAX_LENGTH)
  serverCode!: string;

  @ApiProperty({
    minLength: AccountIdentifierLimits.USERNAME_MIN_LENGTH,
    maxLength: AccountIdentifierLimits.USERNAME_MAX_LENGTH,
  })
  @IsNotBlank()
  @MaxLength(AccountIdentifierLimits.USERNAME_MAX_LENGTH)
  username!: string;

  @ApiProperty({ format: 'email', maxLength: AccountIdentifierLimits.EMAIL_MAX_LENGTH })
  @IsNotBlank()
  @IsEmail()
  @MaxLength(AccountIdentifierLimits.EMAIL_MAX_LENGTH)
  email!: string;

  @ApiProperty({
    format: 'password',
    minLength: ChosenPasswordLimits.MIN_LENGTH,
    maxLength: ChosenPasswordLimits.MAX_LENGTH,
  })
  @IsNotBlank()
  @MaxLength(PASSWORD_MAX_UNITS)
  password!: string;
}

export class PasskeyRegistrationResponse {
  @ApiProperty({ format: 'uuid' })
  registrationId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'WebAuthn PublicKeyCredentialCreationOptionsJSON.',
  })
  passkeyOptions!: Record<string, unknown>;
}

export class CompleteFirstAdministratorRequest extends StartFirstAdministratorRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  registrationId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'WebAuthn RegistrationResponseJSON.',
  })
  @IsObject()
  passkeyResponse!: Record<string, unknown>;
}

export class FirstAdministratorResponse {
  @ApiProperty({ format: 'uuid' })
  userId!: string;

  @ApiProperty()
  username!: string;
}
