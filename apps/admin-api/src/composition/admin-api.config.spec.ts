import 'reflect-metadata';
import { ConfigurationError, loadConfig } from '@adapters/runtime-common';
import { describe, expect, it } from 'vitest';
import { AdminApiConfig } from './admin-api.config.js';

const valid = { PORT: '3001', ADMIN_WEB_ORIGIN: 'https://gafete.example.com' };

describe('AdminApiConfig', () => {
  it.each([{}, { SERVER_CODE: '' }])('has no server code with %j (CA-36)', (environment) => {
    expect(loadConfig(AdminApiConfig, { ...valid, ...environment }).SERVER_CODE).toBeUndefined();
  });

  it.each(['https://gafete.example.com:8443', 'http://localhost:4200'])('accepts %s', (origin) => {
    expect(loadConfig(AdminApiConfig, { ...valid, ADMIN_WEB_ORIGIN: origin })).toMatchObject({
      ADMIN_WEB_ORIGIN: origin,
    });
  });

  it.each(['http://gafete.example.com', 'https://gafete.example.com/', 'gafete.example.com', ''])(
    'rejects the origin %j (ADR-013 §5)',
    (origin) => {
      expect(() => loadConfig(AdminApiConfig, { ...valid, ADMIN_WEB_ORIGIN: origin })).toThrow(
        ConfigurationError,
      );
    },
  );

  it('uses the suggested session durations by default (ADR-015 §3–4)', () => {
    expect(loadConfig(AdminApiConfig, valid)).toMatchObject({
      SESSION_IDLE_MINUTES: 30,
      SESSION_MAX_DAYS: 30,
      REAUTHENTICATION_MINUTES: 5,
    });
  });
});
