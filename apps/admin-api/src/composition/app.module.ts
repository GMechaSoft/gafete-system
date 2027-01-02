import { HttpPlatformModule } from '@adapters/http-common';
import { PostgresConfig } from '@adapters/persistence-typeorm-postgres';
import { SignInLimitConfig, ValkeyConfig } from '@adapters/token-store-redis';
import { Module } from '@nestjs/common';
import { CqrsModule } from '@nestjs/cqrs';
import { AdminApiConfig } from './admin-api.config.js';
import { AdminIdentityModule } from './admin-identity.module.js';

/**
 * Composition root of the admin API (ADR-009): the only place that binds ports to
 * concrete adapters. HTTP controllers live in `src/http/<feature>` and are registered here.
 */
@Module({
  imports: [
    HttpPlatformModule.forRoot(AdminApiConfig, [PostgresConfig, ValkeyConfig, SignInLimitConfig]),
    CqrsModule.forRoot(),
    AdminIdentityModule,
  ],
})
export class AppModule {}
