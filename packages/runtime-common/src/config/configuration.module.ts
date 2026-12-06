import { type DynamicModule, Module, type Provider } from '@nestjs/common';
import {
  type ConfigSchema,
  type LoadedConfiguration,
  loadConfiguration,
} from './load-configuration.js';
import type { RuntimeConfig } from './runtime-config.js';

/** Injection token of the running process's own configuration (its first schema). */
export const PROCESS_CONFIG = Symbol('ProcessConfig');

const LOADED_CONFIGURATION = Symbol('LoadedConfiguration');

/**
 * Global configuration of one process (ADR-019). When the application starts, the
 * process schema and the schemas of the adapters it composes are validated together;
 * each validated instance is then injectable under its schema class.
 */
@Module({})
export class ConfigurationModule {
  static forRoot(
    processSchema: ConfigSchema<RuntimeConfig>,
    adapterSchemas: readonly ConfigSchema[] = [],
  ): DynamicModule {
    const schemas = [...new Set([processSchema, ...adapterSchemas])];
    const schemaProviders = schemas.map((schema): Provider => ({
      provide: schema,
      inject: [LOADED_CONFIGURATION],
      useFactory: (configuration: LoadedConfiguration) => configuration.get(schema),
    }));

    return {
      module: ConfigurationModule,
      global: true,
      providers: [
        {
          provide: LOADED_CONFIGURATION,
          useFactory: () => loadConfiguration(schemas, process.env),
        },
        ...schemaProviders,
        { provide: PROCESS_CONFIG, useExisting: processSchema },
      ],
      exports: [...schemas, PROCESS_CONFIG],
    };
  }
}
