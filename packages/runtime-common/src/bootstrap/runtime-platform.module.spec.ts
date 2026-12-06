import 'reflect-metadata';
import { Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { IsString } from 'class-validator';
import { Logger } from 'nestjs-pino';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ConfigurationError } from '../config/configuration-error.js';
import { PROCESS_CONFIG } from '../config/configuration.module.js';
import { RuntimeConfig } from '../config/runtime-config.js';
import { RuntimePlatformModule } from './runtime-platform.module.js';

class WorkerTestConfig extends RuntimeConfig {}

class AdapterTestConfig {
  @IsString()
  BROKER_URL!: string;
}

@Module({ imports: [RuntimePlatformModule.forRoot(WorkerTestConfig, [AdapterTestConfig])] })
class WorkerTestModule {}

describe('RuntimePlatformModule', () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it('provides each validated schema, the process configuration and the logger', async () => {
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('BROKER_URL', 'amqp://localhost');

    const app = await NestFactory.createApplicationContext(WorkerTestModule, { logger: false });

    expect(app.get(AdapterTestConfig).BROKER_URL).toBe('amqp://localhost');
    expect(app.get(PROCESS_CONFIG)).toBe(app.get(WorkerTestConfig));
    expect(app.get(WorkerTestConfig).LOG_LEVEL).toBe('silent');
    expect(app.get(Logger)).toBeInstanceOf(Logger);
    await app.close();
  });

  it('fails at startup when an adapter variable is missing', async () => {
    vi.stubEnv('LOG_LEVEL', 'silent');
    vi.stubEnv('BROKER_URL', undefined);

    await expect(
      NestFactory.createApplicationContext(WorkerTestModule, {
        logger: false,
        abortOnError: false,
      }),
    ).rejects.toThrow(ConfigurationError);
  });
});
