import { createHash, randomBytes } from 'node:crypto';
import type { SecretTokens } from '@core/application';

const TOKEN_BYTES = 32;

/** 256-bit tokens. With that much entropy, plain SHA-256 is a safe digest (ADR-015 §1). */
export class RandomSecretTokens implements SecretTokens {
  issue(): string {
    return randomBytes(TOKEN_BYTES).toString('base64url');
  }

  fingerprint(secret: string): string {
    return createHash('sha256').update(secret).digest('base64url');
  }
}
