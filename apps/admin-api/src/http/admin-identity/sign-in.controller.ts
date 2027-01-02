import { AllowAnonymous } from '@adapters/http-common';
import { CompleteAdminSignInCommand, StartAdminSignInCommand } from '@core/application';
import { Body, Controller, Header, HttpCode, HttpStatus, Ip, Post, Res } from '@nestjs/common';
import { CommandBus } from '@nestjs/cqrs';
import {
  ApiOkResponse,
  ApiTags,
  ApiTooManyRequestsResponse,
  ApiUnauthorizedResponse,
} from '@nestjs/swagger';
import { setSessionCookies, type CookieResponse } from './session-cookies.js';
import {
  CompleteSignInRequest,
  PendingSignInResponse,
  SessionResponse,
  StartSignInRequest,
} from './sign-in.dto.js';

/** Sign-in with password and passkey (RF-12, ADR-024). The session exists after both. */
@ApiTags('sign-in')
@AllowAnonymous()
@Controller('sign-in')
export class SignInController {
  constructor(private readonly commandBus: CommandBus) {}

  @Post()
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: PendingSignInResponse })
  @ApiUnauthorizedResponse({ description: 'The same answer for every reason (CA-04).' })
  @ApiTooManyRequestsResponse({ description: 'Too many failures: see Retry-After.' })
  async start(
    @Body() request: StartSignInRequest,
    @Ip() ipAddress: string | undefined,
  ): Promise<PendingSignInResponse> {
    const pending = await this.commandBus.execute(
      new StartAdminSignInCommand(
        {
          username: request.username,
          password: request.password,
          keepSignedIn: request.keepSignedIn ?? false,
        },
        ipAddress,
      ),
    );
    return {
      signInToken: pending.signInToken,
      passkeyAction: pending.passkeyAction,
      passkeyOptions: { ...pending.passkeyOptions },
      mustChangePassword: pending.mustChangePassword,
    };
  }

  @Post('passkey')
  @HttpCode(HttpStatus.OK)
  @Header('Cache-Control', 'no-store')
  @ApiOkResponse({ type: SessionResponse, description: 'Sets the session cookie.' })
  @ApiUnauthorizedResponse({ description: 'The sign-in expired or the passkey was rejected.' })
  async complete(
    @Body() request: CompleteSignInRequest,
    @Ip() ipAddress: string | undefined,
    @Res({ passthrough: true }) response: CookieResponse,
  ): Promise<SessionResponse> {
    const session = await this.commandBus.execute(
      new CompleteAdminSignInCommand(
        {
          signInToken: request.signInToken,
          passkeyResponse: request.passkeyResponse,
          newPassword: request.newPassword,
        },
        ipAddress,
      ),
    );
    setSessionCookies(response, session);
    return { username: session.username, role: session.role };
  }
}
