import 'reflect-metadata';
import { IsString } from 'class-validator';
import { describe, expect, it } from 'vitest';
import { ConfigurationError, createConfigValidator } from './create-config-validator.js';
import { HttpAppConfig } from './http-app-config.js';

class TestConfig extends HttpAppConfig {
  @IsString()
  SECRET_PEPPER!: string;
}

const validate = createConfigValidator(TestConfig);

describe('createConfigValidator', () => {
  it('converts environment strings and applies defaults', () => {
    const config = validate({
      PORT: '3000',
      SECRET_PEPPER: 'pepper',
      CORS_ALLOWED_ORIGINS: 'https://verify.example.com, http://localhost:5173',
    });

    expect(config).toBeInstanceOf(TestConfig);
    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.LOG_LEVEL).toBe('info');
    expect(config.CORS_ALLOWED_ORIGINS).toEqual([
      'https://verify.example.com',
      'http://localhost:5173',
    ]);
  });

  it('fails fast listing every problem without revealing values', () => {
    const run = () =>
      validate({
        PORT: 'not-a-port',
        NODE_ENV: 'staging',
        CORS_ALLOWED_ORIGINS: 'javascript:alert(1)',
      });

    expect(run).toThrow(ConfigurationError);
    try {
      run();
    } catch (error) {
      const { problems, message } = error as ConfigurationError;
      expect(problems.map((problem) => problem.split(':')[0])).toEqual(
        expect.arrayContaining(['PORT', 'NODE_ENV', 'CORS_ALLOWED_ORIGINS', 'SECRET_PEPPER']),
      );
      expect(message).not.toContain('not-a-port');
      expect(message).not.toContain('alert');
    }
  });

  it('defaults CORS to disabled', () => {
    expect(validate({ PORT: '1', SECRET_PEPPER: 'x' }).CORS_ALLOWED_ORIGINS).toEqual([]);
  });
});
