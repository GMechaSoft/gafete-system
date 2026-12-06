import { Controller, Get, Module } from '@nestjs/common';

export interface HealthResponse {
  readonly status: 'ok';
}

/** Liveness probe: the process is up and serving HTTP. It touches no infrastructure. */
@Controller('health')
export class HealthController {
  @Get()
  check(): HealthResponse {
    return { status: 'ok' };
  }
}

@Module({ controllers: [HealthController] })
export class HealthModule {}
