import 'reflect-metadata';
import type { Server } from 'node:http';
import { configureHttpApplication } from '@adapters/http-common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';
import { POSTGRES_DATA_SOURCE, VALKEY_CLIENT } from './infrastructure.module.js';

const SERVER_CODE = 'the-server-code';
const wizardData = {
  serverCode: SERVER_CODE,
  username: 'ana.perez',
  email: 'ana@example.com',
  password: 'correct horse battery',
};

/** Connections that never leave the process: `pnpm test` needs no Docker. */
const dataSource = {
  isInitialized: true,
  initialize: vi.fn(() => Promise.resolve()),
  destroy: vi.fn(() => Promise.resolve()),
  manager: { existsBy: vi.fn(() => Promise.resolve(false)) },
};
const valkey = {
  on: vi.fn(),
  connect: vi.fn(() => Promise.resolve()),
  disconnect: vi.fn(),
  set: vi.fn(() => Promise.resolve('OK')),
  getdel: vi.fn(() => Promise.resolve(null)),
};

describe('admin API composition', () => {
  let app: INestApplication;
  const server = (): Server => app.getHttpServer() as Server;

  beforeAll(async () => {
    vi.stubEnv('PORT', '3001');
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('ADMIN_WEB_ORIGIN', 'https://gafete.example.com');
    vi.stubEnv('SERVER_CODE', SERVER_CODE);
    vi.stubEnv('DATABASE_URL', 'postgres://user:password@localhost:1/unused');
    vi.stubEnv('VALKEY_URL', 'redis://:password@localhost:1/0');
    // The configuration is validated when the module graph is instantiated (compile()).
    const moduleRef = await Test.createTestingModule({ imports: [AppModule] })
      .overrideProvider(POSTGRES_DATA_SOURCE)
      .useValue(dataSource)
      .overrideProvider(VALKEY_CLIENT)
      .useValue(valkey)
      .compile();
    app = moduleRef.createNestApplication({ bufferLogs: true });
    configureHttpApplication(app, { corsAllowedOrigins: [] });
    await app.init();
    // Here and not in a test: Vitest clears the mocks' calls before each one.
    expect(dataSource.initialize).toHaveBeenCalledOnce();
    expect(valkey.connect).toHaveBeenCalledOnce();
  });

  beforeEach(() => {
    dataSource.manager.existsBy.mockResolvedValue(false);
    valkey.set.mockClear();
  });

  afterAll(async () => {
    await app.close();
    vi.unstubAllEnvs();
    expect(dataSource.destroy).toHaveBeenCalledOnce();
    expect(valkey.disconnect).toHaveBeenCalledOnce();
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

  describe('first-Administrator wizard', () => {
    const optionsPath = '/setup/first-administrator/passkey-options';

    it.each([
      [false, true],
      [true, false],
    ])('with an Administrator: %j, reports available: %j', async (exists, available) => {
      dataSource.manager.existsBy.mockResolvedValue(exists);

      const response = await request(server()).get('/setup/status');

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ available });
      expect(response.headers['cache-control']).toBe('no-store');
    });

    it('answers the passkey options for valid data (CA-34)', async () => {
      const response = await request(server()).post(optionsPath).send(wizardData);

      expect(response.status).toBe(200);
      expect(response.body).toMatchObject({
        registrationId: expect.stringMatching(/^[0-9a-f-]{36}$/) as string,
        passkeyOptions: { rp: { id: 'gafete.example.com' }, user: { name: 'ana.perez' } },
      });
      expect(valkey.set).toHaveBeenCalledOnce();
    });

    it('rejects a wrong server code without echoing it (CA-36)', async () => {
      const response = await request(server())
        .post(optionsPath)
        .send({ ...wizardData, serverCode: 'wrong-guess' });

      expect(response.status).toBe(403);
      expect(response.body).toMatchObject({ code: 'SERVER_CODE_REJECTED' });
      expect(response.text).not.toContain('wrong-guess');
      expect(response.text).not.toContain(SERVER_CODE);
    });

    it('closes once an Administrator exists (CA-35)', async () => {
      dataSource.manager.existsBy.mockResolvedValue(true);

      const response = await request(server()).post(optionsPath).send(wizardData);

      expect(response.status).toBe(409);
      expect(response.body).toMatchObject({ code: 'SETUP_ALREADY_COMPLETED' });
    });

    it.each([
      ['blank fields', { username: '  ' }],
      ['an invalid e-mail', { email: 'nope' }],
      ['a short password', { password: 'short' }],
      ['a common password', { password: 'qwerty123456' }],
      ['unknown properties', { role: 'ADMINISTRATOR' }],
    ])('answers 400 for %s', async (_label, changes) => {
      const response = await request(server())
        .post(optionsPath)
        .send({ ...wizardData, ...changes });

      expect(response.status).toBe(400);
      expect(valkey.set).not.toHaveBeenCalled();
    });

    it('answers 422 for an unknown passkey registration', async () => {
      const response = await request(server())
        .post('/setup/first-administrator')
        .send({
          ...wizardData,
          registrationId: '019aed2c-6c00-7000-8000-000000000001',
          passkeyResponse: {},
        });

      expect(response.status).toBe(422);
      expect(response.body).toMatchObject({ code: 'PASSKEY_REGISTRATION_EXPIRED' });
    });
  });
});
