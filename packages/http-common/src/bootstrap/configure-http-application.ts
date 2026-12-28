import type { INestApplication } from '@nestjs/common';
import { HttpAdapterHost } from '@nestjs/core';
import helmet from 'helmet';
import { Logger } from 'nestjs-pino';
import { ProblemDetailsExceptionFilter } from '../errors/problem-details.filter.js';
import { createValidationPipe } from '../validation/create-validation-pipe.js';

export interface HttpApplicationOptions {
  /** Browser origins allowed by CORS; empty disables CORS. */
  readonly corsAllowedOrigins: readonly string[];
  /** Reverse proxies whose `X-Forwarded-For` entries are trusted; none by default. */
  readonly trustedProxyHops?: number;
}

/**
 * Cross-cutting HTTP setup shared by both APIs, applied in each `main.ts` after
 * `NestFactory.create`: structured logger, security headers, CORS, validation and the
 * single problem+json filter (ADR-008, RNF-SEG-03).
 */
export function configureHttpApplication(
  app: INestApplication,
  { corsAllowedOrigins, trustedProxyHops = 0 }: HttpApplicationOptions,
): void {
  app.useLogger(app.get(Logger));
  const server = app.getHttpAdapter().getInstance() as { set(name: string, value: unknown): void };
  server.set('trust proxy', trustedProxyHops);
  app.use(helmet());
  if (corsAllowedOrigins.length > 0) {
    app.enableCors({ origin: [...corsAllowedOrigins] });
  }
  app.useGlobalPipes(createValidationPipe());
  app.useGlobalFilters(new ProblemDetailsExceptionFilter(app.get(HttpAdapterHost)));
  app.enableShutdownHooks();
}
