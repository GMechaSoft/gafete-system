import { describe, expect, it } from 'vitest';
import { RuntimeConfig } from '../config/runtime-config.js';
import { createLoggerOptions, loggerSettingsOf } from './create-logger-options.js';

describe('createLoggerOptions', () => {
  it('redacts secrets plus the paths a transport adds', () => {
    const options = createLoggerOptions({ level: 'info', pretty: false }, ['req.headers.cookie']);

    expect(options.level).toBe('info');
    expect(options.redact).toEqual({
      paths: expect.arrayContaining(['req.headers.cookie', '*.password', '*.code', '*.token']),
      censor: '[REDACTED]',
    });
    expect(options.transport).toBeUndefined();
  });

  it('uses pino-pretty only when asked', () => {
    const options = createLoggerOptions({ level: 'debug', pretty: true });

    expect(options.transport).toEqual({ target: expect.stringContaining('pino-pretty') });
  });
});

describe('loggerSettingsOf', () => {
  it('prints human-readable logs only in development', () => {
    const config = new RuntimeConfig();

    expect(loggerSettingsOf(config)).toEqual({ level: 'info', pretty: true });

    config.NODE_ENV = 'production';
    expect(loggerSettingsOf(config).pretty).toBe(false);
  });
});
