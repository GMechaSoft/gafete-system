import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import { HttpAppConfig } from './http-app-config.js';

describe('HttpAppConfig', () => {
  it('converts the port and splits the CORS origins', () => {
    const config = loadConfig(HttpAppConfig, {
      PORT: '3000',
      CORS_ALLOWED_ORIGINS: 'https://verify.example.com, http://localhost:5173',
    });

    expect(config.PORT).toBe(3000);
    expect(config.NODE_ENV).toBe('development');
    expect(config.CORS_ALLOWED_ORIGINS).toEqual([
      'https://verify.example.com',
      'http://localhost:5173',
    ]);
  });

  it('defaults CORS to disabled', () => {
    expect(loadConfig(HttpAppConfig, { PORT: '1' }).CORS_ALLOWED_ORIGINS).toEqual([]);
  });

  it.each([
    ['PORT', { PORT: 'not-a-port' }],
    ['PORT', { PORT: '70000' }],
    ['CORS_ALLOWED_ORIGINS', { PORT: '1', CORS_ALLOWED_ORIGINS: 'javascript:alert(1)' }],
  ])('rejects an invalid %s', (variable, environment) => {
    expect(() => loadConfig(HttpAppConfig, environment)).toThrow(ConfigurationError);
    expect(() => loadConfig(HttpAppConfig, environment)).toThrow(`- ${variable}:`);
  });
});
