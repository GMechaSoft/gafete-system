import { IsNotBlank } from '@adapters/http-common';
import {
  AdministrativeRoles,
  ChosenPasswordLimits,
  type AdministrativeRole,
} from '@core/application';
import { ApiProperty, ApiPropertyOptional } from '@nestjs/swagger';
import { IsBoolean, IsObject, IsOptional, IsString, Matches, MaxLength } from 'class-validator';

/** Longer than any valid username, so a wrong one gets the usual answer (CA-04). */
const USERNAME_INPUT_MAX_LENGTH = 254;
/** `MaxLength` counts UTF-16 units and the policy code points, which take up to two. */
const PASSWORD_MAX_UNITS = ChosenPasswordLimits.MAX_LENGTH * 2;
/** 32 bytes in base64url. */
const TOKEN_FORMAT = /^[\w-]{43}$/;

export class StartSignInRequest {
  @ApiProperty({ maxLength: USERNAME_INPUT_MAX_LENGTH })
  @IsString()
  @MaxLength(USERNAME_INPUT_MAX_LENGTH)
  username!: string;

  @ApiProperty({ format: 'password', maxLength: PASSWORD_MAX_UNITS })
  @IsString()
  @MaxLength(PASSWORD_MAX_UNITS)
  password!: string;

  @ApiPropertyOptional({ default: false, description: '"Keep me signed in".' })
  @IsOptional()
  @IsBoolean()
  keepSignedIn?: boolean;
}

export class PendingSignInResponse {
  @ApiProperty({ description: 'Sent back in the last step. Secret, single use, 5 minutes.' })
  signInToken!: string;

  @ApiProperty({
    enum: ['VERIFY', 'REGISTER'],
    description: 'REGISTER when the user has no passkey yet.',
  })
  passkeyAction!: 'VERIFY' | 'REGISTER';

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description:
      'WebAuthn PublicKeyCredentialRequestOptionsJSON to verify, or ' +
      'PublicKeyCredentialCreationOptionsJSON to register.',
  })
  passkeyOptions!: Record<string, unknown>;

  @ApiProperty({ description: 'Whether the last step must include a new password.' })
  mustChangePassword!: boolean;
}

export class CompleteSignInRequest {
  @ApiProperty()
  @Matches(TOKEN_FORMAT)
  signInToken!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'WebAuthn AuthenticationResponseJSON or RegistrationResponseJSON.',
  })
  @IsObject()
  passkeyResponse!: Record<string, unknown>;

  @ApiPropertyOptional({
    format: 'password',
    minLength: ChosenPasswordLimits.MIN_LENGTH,
    maxLength: ChosenPasswordLimits.MAX_LENGTH,
    description: 'Only when mustChangePassword was true.',
  })
  @IsOptional()
  @IsNotBlank()
  @MaxLength(PASSWORD_MAX_UNITS)
  newPassword?: string;
}

export class SessionResponse {
  @ApiProperty()
  username!: string;

  @ApiProperty({ enum: Object.values(AdministrativeRoles) })
  role!: AdministrativeRole;
}

export class PasskeyPromptResponse {
  @ApiProperty({ format: 'uuid' })
  ceremonyId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'Options for navigator.credentials, as JSON.',
  })
  passkeyOptions!: Record<string, unknown>;
}
