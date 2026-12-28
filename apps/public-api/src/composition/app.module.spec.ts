import 'reflect-metadata';
import type { Server } from 'node:http';
import { configureHttpApplication } from '@adapters/http-common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';

describe('public API composition', () => {
  let app: INestApplication;
  const server = (): Server => app.getHttpServer() as Server;

  beforeAll(async () => {
    vi.stubEnv('PORT', '3000');
    vi.stubEnv('LOG_LEVEL', 'silent');
    // The configuration is validated when the module graph is instantiated (compile()).
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] }).compile();
    app = moduleRef.createNestApplication({ bufferLogs: true });
    configureHttpApplication(app, { corsAllowedOrigins: [] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
  });

  it('answers the liveness probe with security headers and a correlation id', async () => {
    const response = await request(server()).get('/health');

    expect(response.status).toBe(200);
    expect(response.body).toEqual({ status: 'ok' });
    expect(response.headers['x-content-type-options']).toBe('nosniff');
    expect(response.headers['x-powered-by']).toBeUndefined();
    expect(response.headers['x-request-id']).toMatch(/^[0-9a-f-]{36}$/);
  });

  it('answers unknown routes with problem+json', async () => {
    const response = await request(server()).get('/does-not-exist');

    expect(response.status).toBe(404);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
  });

  it.each(['/setup/status', '/setup/first-administrator'])(
    'has no administrative route %s (CA-52)',
    async (path) => {
      expect((await request(server()).get(path)).status).toBe(404);
      expect((await request(server()).post(path)).status).toBe(404);
    },
  );
});
