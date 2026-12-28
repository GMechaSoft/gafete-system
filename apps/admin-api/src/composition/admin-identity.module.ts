import {
  CompleteFirstAdministratorSetupHandler,
  GetSetupStatusHandler,
  SetupGate,
  StartFirstAdministratorSetupHandler,
} from '@core/application';
import { Module } from '@nestjs/common';
import { SetupController } from '../http/admin-identity/setup.controller.js';
import { InfrastructureModule } from './infrastructure.module.js';

/** Administrative accounts: for now, the first-Administrator wizard (RF-12, ADR-014). */
@Module({
  imports: [InfrastructureModule],
  controllers: [SetupController],
  providers: [
    SetupGate,
    GetSetupStatusHandler,
    StartFirstAdministratorSetupHandler,
    CompleteFirstAdministratorSetupHandler,
  ],
})
export class AdminIdentityModule {}
