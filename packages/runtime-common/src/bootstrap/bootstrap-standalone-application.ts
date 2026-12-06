import type { INestApplicationContext, Type } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { Logger } from 'nestjs-pino';

/**
 * Creates and starts a process without HTTP (the audit worker). The root module must
 * import `RuntimePlatformModule.forRoot(...)`, which validates the configuration.
 */
export async function bootstrapStandaloneApplication(
  rootModule: Type<unknown>,
): Promise<INestApplicationContext> {
  const app = await NestFactory.createApplicationContext(rootModule, { bufferLogs: true });
  app.useLogger(app.get(Logger));
  app.enableShutdownHooks();
  return app;
}
