import { createHash, timingSafeEqual } from 'node:crypto';
import type { ServerCodeVerifier } from '@core/application';

/** Compares with the server code of the private configuration (ADR-014 §1), in constant time. */
export class ConfiguredServerCodeVerifier implements ServerCodeVerifier {
  /** Hashed so both sides have the same length and the code itself is not kept. */
  readonly #digest: Buffer | null;

  constructor(serverCode: string | undefined) {
    this.#digest = serverCode ? digestOf(serverCode) : null;
  }

  get isConfigured(): boolean {
    return this.#digest !== null;
  }

  matches(serverCode: string): boolean {
    return this.#digest !== null && timingSafeEqual(this.#digest, digestOf(serverCode));
  }
}

function digestOf(value: string): Buffer {
  return createHash('sha256').update(value, 'utf8').digest();
}
