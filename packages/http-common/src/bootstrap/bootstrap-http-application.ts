import type { INestApplication, Type } from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { NestFactory } from '@nestjs/core';
import type { HttpAppConfig } from '../config/http-app-config.js';
import { configureHttpApplication } from './configure-http-application.js';

/**
 * Creates, configures and starts an API process. The root module must import
 * `HttpPlatformModule.forRoot(...)`, which provides the validated configuration.
 */
export async function bootstrapHttpApplication(
  rootModule: Type<unknown>,
): Promise<INestApplication> {
  const app = await NestFactory.create(rootModule, { bufferLogs: true });
  const config = app.get<ConfigService<HttpAppConfig, true>>(ConfigService);

  configureHttpApplication(app, {
    corsAllowedOrigins: config.get('CORS_ALLOWED_ORIGINS', { infer: true }),
  });
  await app.listen(config.get('PORT', { infer: true }));
  return app;
}
