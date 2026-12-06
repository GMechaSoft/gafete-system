import { type ClassConstructor, plainToInstance } from 'class-transformer';
import { validateSync } from 'class-validator';

/**
 * Invalid or missing configuration found at startup (RNF-SEG-03). Port of finance-app's
 * `ConfigurationException`. It names the variables and failed rules, never their values,
 * which may be secrets.
 */
export class ConfigurationError extends Error {
  readonly problems: readonly string[];

  constructor(problems: readonly string[]) {
    super(`Invalid configuration:\n- ${problems.join('\n- ')}`);
    this.name = 'ConfigurationError';
    this.problems = Object.freeze([...problems]);
  }
}

/**
 * Builds the `validate` function for `ConfigModule.forRoot`: converts environment
 * strings into the schema class (numbers via implicit conversion) and fails fast with
 * every problem at once.
 */
export function createConfigValidator<TConfig extends object>(
  schema: ClassConstructor<TConfig>,
): (raw: Record<string, unknown>) => TConfig {
  return (raw) => {
    const config = plainToInstance(schema, raw, { enableImplicitConversion: true });
    const errors = validateSync(config, { forbidUnknownValues: true });
    if (errors.length > 0) {
      throw new ConfigurationError(
        errors.map(
          (error) => `${error.property}: ${Object.keys(error.constraints ?? {}).join(', ')}`,
        ),
      );
    }
    return config;
  };
}
