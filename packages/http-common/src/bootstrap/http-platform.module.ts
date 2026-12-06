import {
  type ConfigSchema,
  ConfigurationModule,
  loggerSettingsOf,
  PROCESS_CONFIG,
} from '@adapters/runtime-common';
import { type DynamicModule, Module } from '@nestjs/common';
import { LoggerModule } from 'nestjs-pino';
import type { HttpAppConfig } from '../config/http-app-config.js';
import { HealthModule } from '../health/health.module.js';
import { createHttpLoggerParams } from '../logging/create-http-logger-params.js';

/**
 * Infrastructure every API process needs, imported once by each root module: validated
 * configuration of the API and of the adapters it composes (fails fast at startup),
 * structured logging with correlation ids and `/health`.
 */
@Module({})
export class HttpPlatformModule {
  static forRoot<TConfig extends HttpAppConfig>(
    processSchema: ConfigSchema<TConfig>,
    adapterSchemas: readonly ConfigSchema[] = [],
  ): DynamicModule {
    return {
      module: HttpPlatformModule,
      imports: [
        ConfigurationModule.forRoot(processSchema, adapterSchemas),
        LoggerModule.forRootAsync({
          inject: [PROCESS_CONFIG],
          useFactory: (config: HttpAppConfig) => createHttpLoggerParams(loggerSettingsOf(config)),
        }),
        HealthModule,
      ],
    };
  }
}
