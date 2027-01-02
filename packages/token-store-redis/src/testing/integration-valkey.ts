// Integration test support (ADR-022 §3). Excluded from the build.
import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import type { Redis } from 'ioredis';
import { createValkeyClient } from '../connection/create-valkey-client.js';

/** The `.env` of docker-compose.yml at the repository root. */
const COMPOSE_ENV_FILE = fileURLToPath(new URL('../../../../.env', import.meta.url));

/** Connects to the Valkey of docker-compose.yml. Tests use unique keys: it is shared. */
export async function connectIntegrationValkey(): Promise<Redis> {
  if (existsSync(COMPOSE_ENV_FILE)) process.loadEnvFile(COMPOSE_ENV_FILE);
  const { VALKEY_PASSWORD, VALKEY_PORT = '6379' } = process.env;
  if (!VALKEY_PASSWORD) {
    throw new Error(
      'Integration tests use the Valkey of docker-compose.yml: copy .env.example to .env and ' +
        'run `docker compose up -d --wait valkey`.',
    );
  }
  const url = `redis://:${encodeURIComponent(VALKEY_PASSWORD)}@localhost:${VALKEY_PORT}/0`;
  const client = createValkeyClient({ VALKEY_URL: url }, 'gafete-integration-tests');
  await client.connect();
  return client;
}
