import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import { createValkeyClient } from './create-valkey-client.js';
import { ValkeyConfig } from './valkey-config.js';

describe('ValkeyConfig', () => {
  it.each([
    'redis://:change-me@localhost:6379',
    'redis://gafete:change-me@127.0.0.1:6379/0',
    'rediss://:change-me@valkey.internal:6380',
  ])('accepts %s', (url) => {
    expect(loadConfig(ValkeyConfig, { VALKEY_URL: url }).VALKEY_URL).toBe(url);
  });

  it.each(['http://localhost:6379', 'localhost:6379', ''])('rejects %j', (url) => {
    expect(() => loadConfig(ValkeyConfig, { VALKEY_URL: url })).toThrow(ConfigurationError);
  });
});

describe('createValkeyClient', () => {
  it('creates the client without connecting', () => {
    const config = loadConfig(ValkeyConfig, { VALKEY_URL: 'redis://:change-me@localhost:6379' });
    const client = createValkeyClient(config, 'gafete-public-api');

    expect(client.status).toBe('wait');
    expect(client.options).toMatchObject({
      connectionName: 'gafete-public-api',
      maxRetriesPerRequest: 1,
      password: 'change-me',
    });
    client.disconnect();
  });
});
