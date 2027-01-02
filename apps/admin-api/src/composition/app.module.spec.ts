import 'reflect-metadata';
import type { Server } from 'node:http';
import { configureHttpApplication, createOpenApiDocument } from '@adapters/http-common';
import type { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import request from 'supertest';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { xsrfTokenOf } from '../http/admin-identity/session-cookies.js';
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
  manager: {
    existsBy: vi.fn(() => Promise.resolve(false)),
    findOneBy: vi.fn<() => Promise<unknown>>(() => Promise.resolve(null)),
    findOne: vi.fn<() => Promise<unknown>>(() => Promise.resolve(null)),
    find: vi.fn(() => Promise.resolve([])),
    update: vi.fn(() => Promise.resolve()),
    delete: vi.fn(() => Promise.resolve({ affected: 1 })),
  },
};
const valkey = {
  on: vi.fn(),
  connect: vi.fn(() => Promise.resolve()),
  disconnect: vi.fn(),
  set: vi.fn(() => Promise.resolve('OK')),
  getdel: vi.fn(() => Promise.resolve(null)),
  /** Milliseconds the sign-in limiter answers. */
  eval: vi.fn(() => Promise.resolve(0)),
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

  describe('sign-in', () => {
    const credentials = { username: 'ana', password: 'whatever it is' };

    it.each([credentials, { username: '', password: ' ' }])(
      'answers 401 with one code for %j (CA-04)',
      async (body) => {
        const response = await request(server()).post('/sign-in').send(body);

        expect(response.status).toBe(401);
        expect(response.body).toMatchObject({ code: 'INVALID_CREDENTIALS' });
      },
    );

    it('answers 429 with Retry-After while the account must wait (ADR-023 §2)', async () => {
      valkey.eval.mockResolvedValueOnce(29_001);

      const response = await request(server()).post('/sign-in').send(credentials);

      expect(response.status).toBe(429);
      expect(response.headers['retry-after']).toBe('30');
      expect(response.body).toMatchObject({ code: 'SIGN_IN_ATTEMPTS_EXCEEDED' });
    });

    it('answers 401 for an unknown second step and sets no cookie', async () => {
      const response = await request(server())
        .post('/sign-in/passkey')
        .send({ signInToken: 'x'.repeat(43), passkeyResponse: {} });

      expect(response.status).toBe(401);
      expect(response.body).toMatchObject({ code: 'SIGN_IN_EXPIRED' });
      expect(response.headers['set-cookie']).toBeUndefined();
    });
  });

  describe('session', () => {
    const sessionToken = 'session-token';
    const cookie = `__Host-session=${sessionToken}`;

    beforeEach(() => {
      const now = new Date();
      dataSource.manager.findOneBy.mockResolvedValue({
        id: 'session-1',
        adminUserId: 'user-1',
        keepSignedIn: false,
        lastActivityAt: now,
        expiresAt: new Date(now.getTime() + 60_000),
        passkeyVerifiedAt: now,
      });
      dataSource.manager.findOne.mockResolvedValue({
        id: 'user-1',
        username: 'ana',
        role: 'HR_MANAGER',
        status: 'ENABLED',
      });
      dataSource.manager.delete.mockClear();
    });

    it('protects every route that is not meant to be anonymous', async () => {
      const document = createOpenApiDocument(app, { title: '', description: '', version: '' });
      const routes = Object.entries(document.paths).flatMap(([path, operations]) =>
        Object.keys(operations).map((method) => ({ path, method: method as 'get' | 'post' })),
      );
      const open: string[] = [];
      for (const { path, method } of routes) {
        const response = await request(server())[method](path);
        const { code } = response.body as { code?: string };
        if (code !== 'SESSION_REQUIRED') open.push(`${method} ${path}`);
      }

      expect(open.sort()).toEqual([
        'get /health',
        'get /setup/status',
        'post /setup/first-administrator',
        'post /setup/first-administrator/passkey-options',
        'post /sign-in',
        'post /sign-in/passkey',
      ]);
    });

    it('tells who is signed in, without account secrets', async () => {
      const response = await request(server()).get('/session').set('Cookie', cookie);

      expect(response.status).toBe(200);
      expect(response.body).toEqual({ username: 'ana', role: 'HR_MANAGER' });
    });

    it.each([undefined, 'forged', xsrfTokenOf('another-session')])(
      'rejects a change of state with the XSRF token %j (ADR-015 §6)',
      async (xsrfToken) => {
        const attempt = request(server()).delete('/session').set('Cookie', cookie);
        if (xsrfToken !== undefined) attempt.set('X-XSRF-TOKEN', xsrfToken);
        const response = await attempt;

        expect(response.status).toBe(403);
        expect(response.body).toMatchObject({ code: 'XSRF_TOKEN_REJECTED' });
        expect(dataSource.manager.delete).not.toHaveBeenCalled();
      },
    );

    it('signs out and removes the cookies', async () => {
      const response = await request(server())
        .delete('/session')
        .set('Cookie', cookie)
        .set('X-XSRF-TOKEN', xsrfTokenOf(sessionToken));

      expect(response.status).toBe(204);
      expect(dataSource.manager.delete).toHaveBeenCalledOnce();
      expect(response.headers['set-cookie']).toEqual([
        expect.stringMatching(/^__Host-session=; Path=\/; Expires=Thu, 01 Jan 1970.*Secure/),
        expect.stringMatching(/^XSRF-TOKEN=; Path=\/; Expires=Thu, 01 Jan 1970.*Secure/),
      ]);
    });
  });
});
