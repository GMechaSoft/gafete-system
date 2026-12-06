import { type DynamicModule, Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import type { ClassConstructor } from 'class-transformer';
import { LoggerModule } from 'nestjs-pino';
import { createConfigValidator } from '../config/create-config-validator.js';
import type { HttpAppConfig } from '../config/http-app-config.js';
import { HealthModule } from '../health/health.module.js';
import { createHttpLoggerParams } from '../logging/create-http-logger-params.js';

/**
 * Infrastructure every API process needs, imported once by each root module:
 * validated configuration (fails fast at startup), structured logging and `/health`.
 */
@Module({})
export class HttpPlatformModule {
  static forRoot<TConfig extends HttpAppConfig>(
    configSchema: ClassConstructor<TConfig>,
  ): DynamicModule {
    return {
      module: HttpPlatformModule,
      imports: [
        ConfigModule.forRoot({
          isGlobal: true,
          cache: true,
          // Tests stay hermetic: a developer's local .env must not change their outcome.
          ignoreEnvFile: process.env.NODE_ENV === 'test',
          validate: createConfigValidator(configSchema),
        }),
        LoggerModule.forRootAsync({
          inject: [ConfigService],
          useFactory: (config: ConfigService<HttpAppConfig, true>) =>
            createHttpLoggerParams({
              level: config.get('LOG_LEVEL', { infer: true }),
              pretty: config.get('NODE_ENV', { infer: true }) === 'development',
            }),
        }),
        HealthModule,
      ],
    };
  }
}
