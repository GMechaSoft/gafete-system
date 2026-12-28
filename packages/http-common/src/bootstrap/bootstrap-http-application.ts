import { PROCESS_CONFIG } from '@adapters/runtime-common';
import type { INestApplication, Type } from '@nestjs/common';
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
  const config = app.get<HttpAppConfig>(PROCESS_CONFIG);

  configureHttpApplication(app, {
    corsAllowedOrigins: config.CORS_ALLOWED_ORIGINS,
    trustedProxyHops: config.TRUSTED_PROXY_HOPS,
  });
  await app.listen(config.PORT);
  return app;
}
