import 'reflect-metadata';
import type { Server } from 'node:http';
import { ConflictError, RateLimitExceededError } from '@core/application';
import { Body, Controller, Get, type INestApplication, Module, Post } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { IsInt, Max } from 'class-validator';
import { LoggerModule } from 'nestjs-pino';
import request from 'supertest';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { configureHttpApplication } from '../bootstrap/configure-http-application.js';
import { createHttpLoggerParams } from '../logging/create-http-logger-params.js';
import { IsNotBlank, Trim } from '../validation/string-decorators.js';

class CreateThingRequest {
  @Trim()
  @IsNotBlank()
  readonly name!: string;

  @IsInt()
  @Max(10)
  readonly size!: number;
}

@Controller('things')
class ThingsController {
  @Post()
  create(@Body() body: CreateThingRequest): { name: string } {
    return { name: body.name };
  }

  @Get('conflict')
  conflict(): never {
    throw new ConflictError('THING_ALREADY_EXISTS', 'Duplicate thing.');
  }

  @Get('limited')
  limited(): never {
    throw new RateLimitExceededError(4_200);
  }

  @Get('broken')
  broken(): never {
    throw new Error('database password is hunter2');
  }
}

@Module({
  imports: [LoggerModule.forRoot(createHttpLoggerParams({ level: 'silent', pretty: false }))],
  controllers: [ThingsController],
})
class TestModule {}

describe('ProblemDetailsExceptionFilter (HTTP)', () => {
  let app: INestApplication;
  const server = (): Server => app.getHttpServer() as Server;

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({ imports: [TestModule] }).compile();
    app = moduleRef.createNestApplication({ bufferLogs: true });
    configureHttpApplication(app, { corsAllowedOrigins: [] });
    await app.init();
  });

  afterAll(async () => {
    await app.close();
  });

  it('accepts a valid, trimmed body', async () => {
    const response = await request(server()).post('/things').send({ name: '  lamp ', size: 3 });

    expect(response.status).toBe(201);
    expect(response.body).toEqual({ name: 'lamp' });
  });

  it('reports every edge validation issue as 400 problem+json, without echoing values', async () => {
    const response = await request(server())
      .post('/things')
      .send({ name: '   ', size: 99, extra: 'secret-value' });

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({
      type: 'about:blank',
      title: 'Bad Request',
      status: 400,
      code: 'REQUEST_VALIDATION_FAILED',
    });
    expect(response.body.errors).toEqual(
      expect.arrayContaining([
        { field: 'name', code: 'IS_NOT_BLANK', params: {} },
        { field: 'size', code: 'MAX', params: {} },
        { field: 'extra', code: 'WHITELIST_VALIDATION', params: {} },
      ]),
    );
    expect(JSON.stringify(response.body)).not.toContain('secret-value');
  });

  it('returns the correlation id in the body and the X-Request-Id header', async () => {
    const response = await request(server())
      .get('/things/conflict')
      .set('X-Request-Id', 'proxy-request-0001');

    expect(response.status).toBe(409);
    expect(response.body).toMatchObject({
      code: 'THING_ALREADY_EXISTS',
      correlationId: 'proxy-request-0001',
    });
    expect(response.headers['x-request-id']).toBe('proxy-request-0001');
  });

  it('adds Retry-After to rate-limit responses', async () => {
    const response = await request(server()).get('/things/limited');

    expect(response.status).toBe(429);
    expect(response.headers['retry-after']).toBe('5');
  });

  it('hides unexpected errors behind a generic 500', async () => {
    const response = await request(server()).get('/things/broken');

    expect(response.status).toBe(500);
    expect(response.body).toEqual({
      type: 'about:blank',
      title: 'Internal Server Error',
      status: 500,
      code: 'INTERNAL_ERROR',
      correlationId: expect.any(String),
    });
    expect(JSON.stringify(response.body)).not.toContain('hunter2');
  });

  it('answers unknown routes with 404 problem+json', async () => {
    const response = await request(server()).get('/nowhere');

    expect(response.status).toBe(404);
    expect(response.body).toMatchObject({ code: 'NOT_FOUND', status: 404 });
  });

  it('answers malformed JSON with 400 problem+json', async () => {
    const response = await request(server())
      .post('/things')
      .set('Content-Type', 'application/json')
      .send('{"name": ');

    expect(response.status).toBe(400);
    expect(response.headers['content-type']).toMatch(/^application\/problem\+json/);
    expect(response.body).toMatchObject({ code: 'BAD_REQUEST' });
  });
});
