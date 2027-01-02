import { AllowAnonymous } from '@adapters/http-common';
import {
  CompleteFirstAdministratorSetupCommand,
  GetSetupStatusQuery,
  StartFirstAdministratorSetupCommand,
  type FirstAdministratorInput,
} from '@core/application';
import { Body, Controller, Get, Header, HttpCode, HttpStatus, Ip, Post } from '@nestjs/common';
import { CommandBus, QueryBus } from '@nestjs/cqrs';
import {
  ApiConflictResponse,
  ApiCreatedResponse,
  ApiForbiddenResponse,
  ApiNotFoundResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import {
  CompleteFirstAdministratorRequest,
  FirstAdministratorResponse,
  PasskeyRegistrationResponse,
  SetupStatusResponse,
  StartFirstAdministratorRequest,
} from './first-administrator.dto.js';

/**
 * First-Administrator wizard (RF-12, ADR-014). It has no session: the server code is the
 * credential, and the wizard closes for good once an Administrator exists.
 */
@ApiTags('setup')
@AllowAnonymous()
@Controller('setup')
export class SetupController {
  constructor(
    private readonly commandBus: CommandBus,
    private readonly queryBus: QueryBus,
  ) {}

  @Get('status')
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: SetupStatusResponse })
  async status(): Promise<SetupStatusResponse> {
    const { available } = await this.queryBus.execute(new GetSetupStatusQuery());
    return { available };
  }

  @Post('first-administrator/passkey-options')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PasskeyRegistrationResponse })
  @ApiForbiddenResponse({ description: 'Wrong server code.' })
  @ApiNotFoundResponse({ description: 'The server has no server code.' })
  @ApiConflictResponse({ description: 'An Administrator already exists.' })
  async start(
    @Body() request: StartFirstAdministratorRequest,
  ): Promise<PasskeyRegistrationResponse> {
    const registration = await this.commandBus.execute(
      new StartFirstAdministratorSetupCommand(toInput(request)),
    );
    return {
      registrationId: registration.registrationId,
      passkeyOptions: { ...registration.passkeyOptions },
    };
  }

  @Post('first-administrator')
  @ApiCreatedResponse({ type: FirstAdministratorResponse })
  @ApiForbiddenResponse({ description: 'Wrong server code.' })
  @ApiNotFoundResponse({ description: 'The server has no server code.' })
  @ApiConflictResponse({ description: 'An Administrator already exists.' })
  @ApiUnprocessableEntityResponse({ description: 'The passkey expired or was not verified.' })
  async complete(
    @Body() request: CompleteFirstAdministratorRequest,
    @Ip() ipAddress: string | undefined,
  ): Promise<FirstAdministratorResponse> {
    const { userId, username } = await this.commandBus.execute(
      new CompleteFirstAdministratorSetupCommand(
        toInput(request),
        { registrationId: request.registrationId, response: request.passkeyResponse },
        ipAddress,
      ),
    );
    return { userId, username };
  }
}

function toInput(request: StartFirstAdministratorRequest): FirstAdministratorInput {
  return {
    serverCode: request.serverCode,
    username: request.username,
    email: request.email,
    password: request.password,
  };
}
