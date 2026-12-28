import 'reflect-metadata';
import { IsInt, IsString, Max, Min } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ConfigurationError } from './configuration-error.js';
import { loadConfig, loadConfiguration } from './load-configuration.js';
import { RuntimeConfig } from './runtime-config.js';

class ProcessTestConfig extends RuntimeConfig {
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT!: number;
}

class AdapterTestConfig {
  @IsString()
  SECRET_PEPPER!: string;
}

function problemsOf(run: () => unknown): readonly string[] {
  try {
    run();
  } catch (error) {
    if (error instanceof ConfigurationError) return error.problems;
    throw error;
  }
  throw new Error('Expected a ConfigurationError.');
}

describe('loadConfiguration', () => {
  it('converts environment strings and applies defaults', () => {
    const config = loadConfig(ProcessTestConfig, { PORT: '3000' });

    expect(config).toBeInstanceOf(ProcessTestConfig);
    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.LOG_LEVEL).toBe('info');
  });

  it('gives each schema only the variables it declares', () => {
    const configuration = loadConfiguration([ProcessTestConfig, AdapterTestConfig], {
      PORT: '3000',
      SECRET_PEPPER: 'pepper',
      PATH: '/usr/bin',
    });

    expect(Object.keys(configuration.get(ProcessTestConfig)).sort()).toEqual([
      'LOG_LEVEL',
      'NODE_ENV',
      'PORT',
      'TIME_ZONE',
    ]);
    expect(configuration.get(AdapterTestConfig)).toEqual({ SECRET_PEPPER: 'pepper' });
  });

  it('reports every problem of every schema at once, without values', () => {
    const run = () =>
      loadConfiguration([ProcessTestConfig, AdapterTestConfig], {
        PORT: 'not-a-port',
        NODE_ENV: 'staging-secret-value',
      });

    expect(run).toThrow(ConfigurationError);
    const problems = problemsOf(run);
    expect(problems.map((problem) => problem.split(':')[0]).sort()).toEqual([
      'NODE_ENV',
      'PORT',
      'SECRET_PEPPER',
    ]);
    expect(problems.join('\n')).not.toMatch(/not-a-port|staging-secret-value/);
  });

  it('refuses a schema that was not loaded', () => {
    const configuration = loadConfiguration([ProcessTestConfig], { PORT: '1' });

    expect(() => configuration.get(AdapterTestConfig)).toThrow(/AdapterTestConfig/);
  });
});
