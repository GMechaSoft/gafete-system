import {
  CompletePasskeyAdditionCommand,
  CompleteReauthenticationCommand,
  SignOutAdminCommand,
  StartPasskeyAdditionCommand,
  StartReauthenticationCommand,
  type AuthenticatedAdminSession,
  type PasskeyPromptDto,
} from '@core/application';
import {
  Body,
  Controller,
  Delete,
  Get,
  Header,
  HttpCode,
  HttpStatus,
  Ip,
  Post,
  Res,
} from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiConflictResponse,
  ApiNoContentResponse,
  ApiOkResponse,
  ApiTags,
  ApiUnauthorizedResponse,
  ApiUnprocessableEntityResponse,
} from '@nestjs/swagger';
import { CurrentSession } from './admin-session.guard.js';
import { PasskeyAnswerRequest } from './passkey-answer.dto.js';
import { clearSessionCookies, type CookieResponse } from './session-cookies.js';
import { PasskeyPromptResponse, SessionResponse } from './sign-in.dto.js';

/** The signed-in user's own session and passkeys (RF-12, ADR-015). */
@ApiTags('session')
@ApiUnauthorizedResponse({ description: 'No active session, or it needs the passkey again.' })
@Controller('session')
export class SessionController {
  constructor(private readonly commandBus: CommandBus) {}

  @Get()
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: SessionResponse })
  current(@CurrentSession() session: AuthenticatedAdminSession): SessionResponse {
    return { username: session.username, role: session.actor.role };
  }

  @Delete()
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'This session is closed.' })
  async signOut(
    @CurrentSession() session: AuthenticatedAdminSession,
    @Ip() ipAddress: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    await this.commandBus.execute(new SignOutAdminCommand(session, 'CURRENT', ipAddress));
    clearSessionCookies(response);
  }

  @Delete('all')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: "Every session of the user is closed, this one's too." })
  async signOutEverywhere(
    @CurrentSession() session: AuthenticatedAdminSession,
    @Ip() ipAddress: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<void> {
    await this.commandBus.execute(new SignOutAdminCommand(session, 'ALL', ipAddress));
    clearSessionCookies(response);
  }

  @Post('reauthentication/passkey-options')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PasskeyPromptResponse })
  async startReauthentication(
    @CurrentSession() session: AuthenticatedAdminSession,
  ): Promise<PasskeyPromptResponse> {
    return toResponse(await this.commandBus.execute(new StartReauthenticationCommand(session)));
  }

  @Post('reauthentication')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'Sensitive actions are allowed for a few minutes.' })
  @ApiUnprocessableEntityResponse({ description: 'The prompt expired or was not verified.' })
  async completeReauthentication(
    @CurrentSession() session: AuthenticatedAdminSession,
    @Body() request: PasskeyAnswerRequest,
    @Ip() ipAddress: string | undefined,
  ): Promise<void> {
    const { ceremonyId, passkeyResponse } = request;
    await this.commandBus.execute(
      new CompleteReauthenticationCommand(session, { ceremonyId, passkeyResponse }, ipAddress),
    );
  }

  @Post('passkeys/passkey-options')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PasskeyPromptResponse })
  async startPasskeyAddition(
    @CurrentSession() session: AuthenticatedAdminSession,
  ): Promise<PasskeyPromptResponse> {
    return toResponse(await this.commandBus.execute(new StartPasskeyAdditionCommand(session)));
  }

  @Post('passkeys')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiNoContentResponse({ description: 'The user may sign in with the new passkey.' })
  @ApiConflictResponse({ description: 'The passkey is already registered.' })
  @ApiUnprocessableEntityResponse({ description: 'The prompt expired or was not verified.' })
  async completePasskeyAddition(
    @CurrentSession() session: AuthenticatedAdminSession,
    @Body() request: PasskeyAnswerRequest,
    @Ip() ipAddress: string | undefined,
  ): Promise<void> {
    const { ceremonyId, passkeyResponse } = request;
    await this.commandBus.execute(
      new CompletePasskeyAdditionCommand(session, { ceremonyId, passkeyResponse }, ipAddress),
    );
  }
}

function toResponse({ ceremonyId, passkeyOptions }: PasskeyPromptDto): PasskeyPromptResponse {
  return { ceremonyId, passkeyOptions: { ...passkeyOptions } };
}
