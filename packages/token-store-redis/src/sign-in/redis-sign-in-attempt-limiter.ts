import { createHash, randomUUID } from 'node:crypto';
import type { SignInAttempt, SignInAttemptLimiter, SignInSubject } from '@core/application';
import type { Redis } from 'ioredis';
import { networkOf } from './network-of.js';
import type { SignInLimitConfig } from './sign-in-limit-config.js';

/** Failures are forgotten after this many times the longest wait without a new one. */
const MEMORY_IN_MAX_WAITS = 4;

/**
 * Each key is a hash: `failures`, `blockedUntil` (ms) and the `attempt` that set it. It uses
 * the server's clock, one for every process.
 *
 * KEYS: account and, when known, address. ARGV: attempt id, first wait, longest wait and
 * memory in ms, then the free failures of each key.
 */
const BEGIN_SCRIPT = `
local time = redis.call('TIME')
local now = time[1] * 1000 + math.floor(time[2] / 1000)
local wait = 0
for _, key in ipairs(KEYS) do
  wait = math.max(wait, tonumber(redis.call('HGET', key, 'blockedUntil') or '0') - now)
end
if wait > 0 then return wait end
for index, key in ipairs(KEYS) do
  local failures = redis.call('HINCRBY', key, 'failures', 1)
  local excess = failures - tonumber(ARGV[4 + index])
  if excess >= 0 then
    local block = math.min(tonumber(ARGV[2]) * 2 ^ math.min(excess, 30), tonumber(ARGV[3]))
    redis.call('HSET', key, 'blockedUntil', string.format('%.0f', now + block), 'attempt', ARGV[1])
  end
  redis.call('PEXPIRE', key, ARGV[4])
end
return 0
`;

/**
 * The account starts over. The address only takes back this attempt, so owning one account
 * does not wipe the failures against others.
 */
const SUCCEED_SCRIPT = `
redis.call('DEL', KEYS[1])
if KEYS[2] and redis.call('EXISTS', KEYS[2]) == 1 then
  if redis.call('HINCRBY', KEYS[2], 'failures', -1) <= 0 then
    redis.call('DEL', KEYS[2])
  elseif redis.call('HGET', KEYS[2], 'attempt') == ARGV[1] then
    redis.call('HDEL', KEYS[2], 'blockedUntil', 'attempt')
  end
end
return 0
`;

/** `SignInAttemptLimiter` on Valkey, with one atomic script per operation (ADR-024 §3). */
export class RedisSignInAttemptLimiter implements SignInAttemptLimiter {
  constructor(
    private readonly client: Pick<Redis, 'eval'>,
    private readonly config: SignInLimitConfig,
  ) {}

  async begin(subject: SignInSubject): Promise<SignInAttempt> {
    const attemptId = randomUUID();
    const keys = keysOf(subject);
    const maxWaitMs = this.config.SIGN_IN_MAX_WAIT_SECONDS * 1_000;
    const waitMs = await this.client.eval(
      BEGIN_SCRIPT,
      keys.length,
      ...keys,
      attemptId,
      this.config.SIGN_IN_FIRST_WAIT_SECONDS * 1_000,
      maxWaitMs,
      maxWaitMs * MEMORY_IN_MAX_WAITS,
      this.config.SIGN_IN_MAX_ACCOUNT_FAILURES,
      this.config.SIGN_IN_MAX_IP_FAILURES,
    );
    return { attemptId, waitMs: Number(waitMs) };
  }

  async succeed(subject: SignInSubject, attemptId: string): Promise<void> {
    const keys = keysOf(subject);
    await this.client.eval(SUCCEED_SCRIPT, keys.length, ...keys, attemptId);
  }
}

/** The username is digested: people sometimes type their password in that field. */
function keysOf({ realm, username, ipAddress }: SignInSubject): string[] {
  const account = createHash('sha256').update(username).digest('base64url');
  const accountKey = `sign-in-failures:${realm}:account:${account}`;
  if (ipAddress === undefined) return [accountKey];
  return [accountKey, `sign-in-failures:${realm}:ip:${networkOf(ipAddress)}`];
}
