import { ApiProperty } from '@nestjs/swagger';
import { IsObject, IsUUID } from 'class-validator';

/** The browser's answer to a passkey prompt inside a session. */
export class PasskeyAnswerRequest {
  @ApiProperty({ format: 'uuid' })
  @IsUUID()
  ceremonyId!: string;

  @ApiProperty({
    type: 'object',
    additionalProperties: true,
    description: 'WebAuthn AuthenticationResponseJSON or RegistrationResponseJSON.',
  })
  @IsObject()
  passkeyResponse!: Record<string, unknown>;
}
