import { type DynamicModule, Module } from '@nestjs/common';
import { LoggerModule, type Params } from 'nestjs-pino';
import { ConfigurationModule, PROCESS_CONFIG } from '../config/configuration.module.js';
import type { ConfigSchema } from '../config/load-configuration.js';
import type { RuntimeConfig } from '../config/runtime-config.js';
import { createLoggerOptions, loggerSettingsOf } from '../logging/create-logger-options.js';

/**
 * Infrastructure of a process without HTTP (the audit worker), imported once by its root
 * module: validated configuration (fails fast at startup) and structured logging. The
 * APIs use `HttpPlatformModule` from `@adapters/http-common` instead.
 */
@Module({})
export class RuntimePlatformModule {
  static forRoot<TConfig extends RuntimeConfig>(
    processSchema: ConfigSchema<TConfig>,
    adapterSchemas: readonly ConfigSchema[] = [],
  ): DynamicModule {
    return {
      module: RuntimePlatformModule,
      imports: [
        ConfigurationModule.forRoot(processSchema, adapterSchemas),
        LoggerModule.forRootAsync({
          inject: [PROCESS_CONFIG],
          useFactory: (config: RuntimeConfig): Params => ({
            pinoHttp: createLoggerOptions(loggerSettingsOf(config)),
          }),
        }),
      ],
    };
  }
}
