import 'reflect-metadata';
import { plainToInstance } from 'class-transformer';
import { getMetadataStorage, validateSync, type ValidationError } from 'class-validator';
import { ConfigurationError } from './configuration-error.js';

/**
 * A configuration schema: a class whose properties are environment variable names, each
 * with at least one class-validator decorator. Defaults apply when the variable is absent.
 */
export type ConfigSchema<TConfig extends object = object> = new () => TConfig;

/** Environment variables as Node exposes them (`process.env`). */
export type Environment = Readonly<Record<string, string | undefined>>;

/** Validated configuration, one instance per schema. */
export interface LoadedConfiguration {
  get<TConfig extends object>(schema: ConfigSchema<TConfig>): TConfig;
}

/**
 * Validates the environment against every schema and reports every problem of every
 * schema at once (RNF-SEG-03). Each instance receives only the variables its schema
 * declares, so a configuration object never carries unrelated secrets.
 */
export function loadConfiguration(
  schemas: readonly ConfigSchema[],
  environment: Environment,
): LoadedConfiguration {
  const instances = new Map<ConfigSchema, object>();
  const problems: string[] = [];

  for (const schema of schemas) {
    const instance = plainToInstance(schema, pickDeclaredVariables(schema, environment), {
      enableImplicitConversion: true,
    });
    problems.push(...describeErrors(validateSync(instance, { forbidUnknownValues: true })));
    instances.set(schema, instance);
  }

  if (problems.length > 0) throw new ConfigurationError(problems);

  return {
    get<TConfig extends object>(schema: ConfigSchema<TConfig>): TConfig {
      const instance = instances.get(schema);
      if (instance === undefined) {
        throw new Error(`Configuration schema ${schema.name} was not loaded.`);
      }
      return instance as TConfig;
    },
  };
}

/** Single-schema shorthand of {@link loadConfiguration}. */
export function loadConfig<TConfig extends object>(
  schema: ConfigSchema<TConfig>,
  environment: Environment,
): TConfig {
  return loadConfiguration([schema], environment).get(schema);
}

function pickDeclaredVariables(schema: ConfigSchema, environment: Environment): Environment {
  const declared = new Set(
    getMetadataStorage()
      .getTargetValidationMetadatas(schema, '', true, false)
      .map((metadata) => metadata.propertyName),
  );
  return Object.fromEntries(
    Object.entries(environment).filter(
      ([name, value]) => declared.has(name) && value !== undefined,
    ),
  );
}

function describeErrors(errors: readonly ValidationError[]): string[] {
  return errors.map(
    (error) => `${error.property}: ${Object.keys(error.constraints ?? {}).join(', ')}`,
  );
}
