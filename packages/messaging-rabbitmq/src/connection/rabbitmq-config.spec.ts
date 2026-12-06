import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import { RabbitMqConfig } from './rabbitmq-config.js';

describe('RabbitMqConfig', () => {
  it.each([
    'amqp://gafete:change-me@localhost:5672',
    'amqp://gafete:change-me@localhost:5672/%2F',
    'amqps://gafete:change-me@broker.internal:5671/gafete',
  ])('accepts %s', (url) => {
    expect(loadConfig(RabbitMqConfig, { RABBITMQ_URL: url }).RABBITMQ_URL).toBe(url);
  });

  it.each(['http://localhost:5672', 'localhost:5672', ''])('rejects %j', (url) => {
    expect(() => loadConfig(RabbitMqConfig, { RABBITMQ_URL: url })).toThrow(ConfigurationError);
  });
});
