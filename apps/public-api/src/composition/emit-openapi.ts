import 'reflect-metadata';
import { emitOpenApiDocument } from '@adapters/http-common';
import { AppModule } from './app.module.js';

// Writes openapi.json, the source of @gafete/contracts (ADR-017 §5): pnpm contracts:generate.
await emitOpenApiDocument(
  AppModule,
  {
    title: 'Gafete public API',
    description: 'Internet-facing API for the mobile app and verify-web (ADR-009).',
    version: '0.0.0',
  },
  'openapi.json',
);
