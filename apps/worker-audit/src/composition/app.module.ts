import { RuntimePlatformModule } from '@adapters/runtime-common';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { WorkerAuditConfig } from './worker-audit.config.js';

/**
 * Composition root of the audit worker (ADR-009): the only place that binds ports to
 * concrete adapters. RabbitMQ consumers live in `src/consumers/<feature>` and are
 * registered here together with the broker, database and archive adapters (ADR-004).
 */
@Module({
  imports: [RuntimePlatformModule.forRoot(WorkerAuditConfig), CqrsModule.forRoot()],
})
export class AppModule {}
