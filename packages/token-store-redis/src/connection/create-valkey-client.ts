import { Redis } from 'ioredis';
import type { ValkeyConfig } from './valkey-config.js';

/**
 * A command is retried once and then fails instead of waiting for Valkey to come back:
 * issuing and verifying badge codes must answer quickly or fail (RNF-RND-01).
 */
const MAX_RETRIES_PER_REQUEST = 1;

/**
 * Creates the Valkey client without connecting; the composition root connects it at
 * startup. `connectionName` identifies the process in `CLIENT LIST`.
 */
export function createValkeyClient(config: ValkeyConfig, connectionName: string): Redis {
  return new Redis(config.VALKEY_URL, {
    lazyConnect: true,
    connectionName,
    maxRetriesPerRequest: MAX_RETRIES_PER_REQUEST,
  });
}
