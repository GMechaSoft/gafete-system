import 'reflect-metadata';
import { ConfigurationError, PROCESS_CONFIG } from '@adapters/runtime-common';
import { NestFactory } from '@nestjs/core';
import { CommandBus } from '@nestjs/cqrs';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { AppModule } from './app.module.js';
import { WorkerAuditConfig } from './worker-audit.config.js';

describe('audit worker composition', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('starts without HTTP, with its validated configuration and the CQRS buses', async () => {
    vi.stubEnv('LOG_LEVEL', 'silent');

    const app = await NestFactory.createApplicationContext(AppModule, { logger: false });

    expect(app.get(PROCESS_CONFIG)).toBeInstanceOf(WorkerAuditConfig);
    expect(app.get(CommandBus)).toBeInstanceOf(CommandBus);
    await app.close();
  });

  it('refuses to start with an invalid configuration', async () => {
    vi.stubEnv('LOG_LEVEL', 'verbose');

    await expect(
      NestFactory.createApplicationContext(AppModule, { logger: false, abortOnError: false }),
    ).rejects.toThrow(ConfigurationError);
  });
});
