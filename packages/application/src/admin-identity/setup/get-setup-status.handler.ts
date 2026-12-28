import { Inject } from '@nestjs/common';
import { QueryHandler, type IQueryHandler } from '@nestjs/cqrs';
import { GetSetupStatusQuery, type SetupStatusDto } from './get-setup-status.query.js';
import { SetupGate } from './setup-gate.js';

@QueryHandler(GetSetupStatusQuery)
export class GetSetupStatusHandler implements IQueryHandler<GetSetupStatusQuery> {
  constructor(@Inject(SetupGate) private readonly gate: SetupGate) {}

  async execute(): Promise<SetupStatusDto> {
    return { available: await this.gate.isOpen() };
  }
}
