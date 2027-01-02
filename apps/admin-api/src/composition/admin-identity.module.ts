import {
  AdminIdentityAudit,
  AuthenticateAdminSessionHandler,
  CompleteAdminSignInHandler,
  CompleteFirstAdministratorSetupHandler,
  CompletePasskeyAdditionHandler,
  CompleteReauthenticationHandler,
  GetSetupStatusHandler,
  RecentPasskeyGate,
  SetupGate,
  SignOutAdminHandler,
  StartAdminSignInHandler,
  StartFirstAdministratorSetupHandler,
  StartPasskeyAdditionHandler,
  StartReauthenticationHandler,
} from '@core/application';
import { Module } from '@nestjs/common';
import { APP_GUARD } from '@nestjs/core';
import { AdminSessionGuard } from '../http/admin-identity/admin-session.guard.js';
import { SessionController } from '../http/admin-identity/session.controller.js';
import { SetupController } from '../http/admin-identity/setup.controller.js';
import { SignInController } from '../http/admin-identity/sign-in.controller.js';
import { InfrastructureModule } from './infrastructure.module.js';

/**
 * Administrative accounts: first-Administrator wizard, sign-in and web session (RF-12). Its
 * guard protects every route of the process, whatever module declares it.
 */
@Module({
  imports: [InfrastructureModule],
  controllers: [SetupController, SignInController, SessionController],
  providers: [
    { provide: APP_GUARD, useClass: AdminSessionGuard },
    AdminIdentityAudit,
    RecentPasskeyGate,
    SetupGate,
    GetSetupStatusHandler,
    StartFirstAdministratorSetupHandler,
    CompleteFirstAdministratorSetupHandler,
    StartAdminSignInHandler,
    CompleteAdminSignInHandler,
    AuthenticateAdminSessionHandler,
    SignOutAdminHandler,
    StartReauthenticationHandler,
    CompleteReauthenticationHandler,
    StartPasskeyAdditionHandler,
    CompletePasskeyAdditionHandler,
  ],
})
export class AdminIdentityModule {}
