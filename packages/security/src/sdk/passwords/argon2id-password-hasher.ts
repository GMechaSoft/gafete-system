import { argon2 as computeArgonHash, randomBytes, timingSafeEqual } from 'node:crypto';
import type { PasswordHasher } from '@core/application';

/** Cost parameters of Argon2id (ADR-018 §1). */
export interface Argon2idParameters {
  /** Memory in 1 KiB blocks. */
  readonly memoryKiB: number;
  readonly passes: number;
  readonly parallelism: number;
}

/** OWASP's minimum for Argon2id: 19 MiB, 2 passes, 1 lane (ADR-018 §1). */
export const DEFAULT_ARGON2ID_PARAMETERS: Argon2idParameters = Object.freeze({
  memoryKiB: 19_456,
  passes: 2,
  parallelism: 1,
});

const ARGON2_VERSION = 19;
const SALT_BYTES = 16;
const HASH_BYTES = 32;

/**
 * Bounds accepted when reading a stored hash, so a corrupted or tampered row cannot make a
 * verification allocate gigabytes or run for minutes.
 */
const STORED_HASH_LIMITS = {
  maxMemoryKiB: 1_048_576,
  maxPasses: 16,
  maxParallelism: 16,
  minSaltBytes: 8,
  minHashBytes: 16,
  maxHashBytes: 64,
} as const;

/** `$argon2id$v=19$m=<memory>,t=<passes>,p=<parallelism>$<salt>$<hash>`, base64 without padding. */
const PHC_PATTERN =
  /^\$argon2id\$v=(\d+)\$m=(\d+),t=(\d+),p=(\d+)\$([A-Za-z0-9+/]+)\$([A-Za-z0-9+/]+)$/;

interface StoredHash {
  readonly parameters: Argon2idParameters;
  readonly salt: Buffer;
  readonly hash: Buffer;
}

/**
 * Argon2id from `node:crypto` (ADR-018). Hashes are stored in PHC format with their
 * parameters, so raising the cost later still verifies old hashes. Passwords are normalized
 * to Unicode NFKC first, so the same password typed on different keyboards matches.
 */
export class Argon2idPasswordHasher implements PasswordHasher {
  constructor(private readonly parameters: Argon2idParameters = DEFAULT_ARGON2ID_PARAMETERS) {}

  async hash(password: string): Promise<string> {
    const salt = randomBytes(SALT_BYTES);
    const hash = await deriveKey(password, salt, this.parameters, HASH_BYTES);
    return formatPhc({ parameters: this.parameters, salt, hash });
  }

  async verify(password: string, passwordHash: string): Promise<boolean> {
    const stored = parsePhc(passwordHash);
    if (stored === undefined) return false;
    const candidate = await deriveKey(password, stored.salt, stored.parameters, stored.hash.length);
    return timingSafeEqual(candidate, stored.hash);
  }
}

function deriveKey(
  password: string,
  salt: Buffer,
  parameters: Argon2idParameters,
  hashBytes: number,
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    // The asynchronous variant runs in the libuv threadpool, off the event loop.
    computeArgonHash(
      'argon2id',
      {
        message: password.normalize('NFKC'),
        nonce: salt,
        memory: parameters.memoryKiB,
        passes: parameters.passes,
        parallelism: parameters.parallelism,
        tagLength: hashBytes,
      },
      (error, derivedKey) => {
        if (error) reject(error);
        else resolve(derivedKey);
      },
    );
  });
}

function formatPhc({ parameters, salt, hash }: StoredHash): string {
  const cost = `m=${parameters.memoryKiB},t=${parameters.passes},p=${parameters.parallelism}`;
  return `$argon2id$v=${ARGON2_VERSION}$${cost}$${toBase64WithoutPadding(salt)}$${toBase64WithoutPadding(hash)}`;
}

function parsePhc(passwordHash: string): StoredHash | undefined {
  const match = PHC_PATTERN.exec(passwordHash);
  if (!match) return undefined;
  const [, version, memory, passes, parallelism, encodedSalt, encodedHash] = match;
  const parameters: Argon2idParameters = {
    memoryKiB: Number(memory),
    passes: Number(passes),
    parallelism: Number(parallelism),
  };
  const salt = Buffer.from(encodedSalt ?? '', 'base64');
  const hash = Buffer.from(encodedHash ?? '', 'base64');
  const isWithinLimits =
    Number(version) === ARGON2_VERSION &&
    parameters.parallelism >= 1 &&
    parameters.parallelism <= STORED_HASH_LIMITS.maxParallelism &&
    parameters.memoryKiB >= 8 * parameters.parallelism &&
    parameters.memoryKiB <= STORED_HASH_LIMITS.maxMemoryKiB &&
    parameters.passes >= 1 &&
    parameters.passes <= STORED_HASH_LIMITS.maxPasses &&
    salt.length >= STORED_HASH_LIMITS.minSaltBytes &&
    hash.length >= STORED_HASH_LIMITS.minHashBytes &&
    hash.length <= STORED_HASH_LIMITS.maxHashBytes;
  return isWithinLimits ? { parameters, salt, hash } : undefined;
}

function toBase64WithoutPadding(bytes: Buffer): string {
  return bytes.toString('base64').replace(/=+$/, '');
}
