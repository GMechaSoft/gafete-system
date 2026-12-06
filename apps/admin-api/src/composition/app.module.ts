import { HttpPlatformModule } from '@adapters/http-common';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AdminApiConfig } from './admin-api.config.js';

/**
 * Composition root of the admin API (ADR-009): the only place that binds ports to
 * concrete adapters. HTTP controllers live in `src/http/<feature>` and are registered here.
 */
@Module({
  imports: [HttpPlatformModule.forRoot(AdminApiConfig), CqrsModule.forRoot()],
})
export class AppModule {}
