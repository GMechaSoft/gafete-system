import { ALLOW_ANONYMOUS } from '@adapters/http-common';
import {
  AdminSessionErrorCodes,
  AuthenticateAdminSessionCommand,
  ForbiddenError,
  UnauthorizedError,
  type AuthenticatedAdminSession,
} from '@core/application';
import {
  createParamDecorator,
  Injectable,
  type CanActivate,
  type ExecutionContext,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { CommandBus } from '@nestjs/cqrs';
import { isXsrfTokenOf, readSessionToken, XSRF_HEADER } from './session-cookies.js';

interface SessionRequest {
  readonly method: string;
  readonly headers: Readonly<Record<string, string | string[] | undefined>>;
  adminSession?: AuthenticatedAdminSession;
}

const SAFE_METHODS = new Set(['GET', 'HEAD', 'OPTIONS']);

/**
 * Requires a session on every route except those marked `@AllowAnonymous()`, and the XSRF
 * token on those that change state (ADR-015 §6). It only authenticates: permissions are
 * checked by the handlers (ADR-021 §4).
 */
@Injectable()
export class AdminSessionGuard implements CanActivate {
  constructor(
    private readonly reflector: Reflector,
    private readonly commandBus: CommandBus,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    const isAnonymous = this.reflector.getAllAndOverride<boolean | undefined>(ALLOW_ANONYMOUS, [
      context.getHandler(),
      context.getClass(),
    ]);
    if (isAnonymous) return true;

    const request = context.switchToHttp().getRequest<SessionRequest>();
    const sessionToken = readSessionToken(request.headers.cookie as string | undefined);
    if (sessionToken === undefined) {
      throw new UnauthorizedError(
        AdminSessionErrorCodes.SESSION_REQUIRED,
        'The request has no session cookie.',
      );
    }
    if (
      !SAFE_METHODS.has(request.method) &&
      !isXsrfTokenOf(sessionToken, request.headers[XSRF_HEADER])
    ) {
      throw new ForbiddenError(
        AdminSessionErrorCodes.XSRF_TOKEN_REJECTED,
        'Missing or wrong XSRF token.',
      );
    }
    request.adminSession = await this.commandBus.execute(
      new AuthenticateAdminSessionCommand(sessionToken),
    );
    return true;
  }
}

/** The session the guard found. Fails on anonymous routes, which have none. */
export const CurrentSession = createParamDecorator(
  (_data: unknown, context: ExecutionContext): AuthenticatedAdminSession => {
    const { adminSession } = context.switchToHttp().getRequest<SessionRequest>();
    if (!adminSession) throw new Error('This route has no session: it allows anonymous access.');
    return adminSession;
  },
);
