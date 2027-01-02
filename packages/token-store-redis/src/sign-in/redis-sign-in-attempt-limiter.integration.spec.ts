import 'reflect-metadata';
import { randomInt, randomUUID } from 'node:crypto';
import { setTimeout as sleep } from 'node:timers/promises';
import type { SignInSubject } from '@core/application';
import type { Redis } from 'ioredis';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { connectIntegrationValkey } from '../testing/integration-valkey.js';
import { RedisSignInAttemptLimiter } from './redis-sign-in-attempt-limiter.js';

const config = {
  SIGN_IN_MAX_ACCOUNT_FAILURES: 3,
  SIGN_IN_MAX_IP_FAILURES: 6,
  SIGN_IN_FIRST_WAIT_SECONDS: 1,
  SIGN_IN_MAX_WAIT_SECONDS: 3,
};
const randomAddress = () => `10.${[1, 2, 3].map(() => randomInt(256)).join('.')}`;
const someone = (changes: Partial<SignInSubject> = {}): SignInSubject => ({
  realm: 'ADMIN_WEB',
  username: randomUUID(),
  ipAddress: randomAddress(),
  ...changes,
});

describe('RedisSignInAttemptLimiter on Valkey (ADR-023 §2)', () => {
  let client: Redis;
  let limiter: RedisSignInAttemptLimiter;
  const wait = async (subject: SignInSubject) => (await limiter.begin(subject)).waitMs;

  beforeAll(async () => {
    client = await connectIntegrationValkey();
    limiter = new RedisSignInAttemptLimiter(client, config);
  });

  afterAll(() => {
    client.disconnect();
  });

  it('makes an account wait after its free failures, from any address', async () => {
    const { username } = someone();
    for (let failure = 0; failure < 3; failure += 1) {
      expect(await wait(someone({ username }))).toBe(0);
    }

    const waitMs = await wait(someone({ username }));
    expect(waitMs).toBeGreaterThan(0);
    expect(waitMs).toBeLessThanOrEqual(1_000);
    expect(await wait(someone())).toBe(0);
  });

  it('doubles the wait up to the maximum and never blocks for good', async () => {
    const subject = someone({ ipAddress: undefined });
    for (let failure = 0; failure < 3; failure += 1) await wait(subject);

    for (const longestMs of [1_000, 2_000, 3_000]) {
      const waitMs = await wait(subject);
      expect(waitMs).toBeGreaterThan(longestMs - 500);
      expect(waitMs).toBeLessThanOrEqual(longestMs);
      await sleep(waitMs + 20);
      expect(await wait(subject)).toBe(0);
    }
    expect(await wait(subject)).toBeLessThanOrEqual(3_000);
  });

  it('makes an address wait when it tries many accounts', async () => {
    const ipAddress = randomAddress();
    for (let failure = 0; failure < 6; failure += 1) {
      expect(await wait(someone({ ipAddress }))).toBe(0);
    }

    expect(await wait(someone({ ipAddress }))).toBeGreaterThan(0);
  });

  it('lets only the free failures through when they come at once', async () => {
    const { username } = someone();

    const waits = await Promise.all(Array.from({ length: 50 }, () => wait(someone({ username }))));

    expect(waits.filter((waitMs) => waitMs === 0)).toHaveLength(3);
  });

  it('forgets the failures of an account that signs in', async () => {
    const subject = someone({ ipAddress: undefined });
    await wait(subject);
    await wait(subject);
    const { attemptId, waitMs } = await limiter.begin(subject);
    expect(waitMs).toBe(0);

    await limiter.succeed(subject, attemptId);

    expect(await wait(subject)).toBe(0);
    expect(await wait(subject)).toBe(0);
  });

  it('does not let one valid account wipe the failures of its address', async () => {
    const ipAddress = randomAddress();
    for (let failure = 0; failure < 5; failure += 1) await wait(someone({ ipAddress }));

    const owner = someone({ ipAddress });
    const { attemptId } = await limiter.begin(owner);
    await limiter.succeed(owner, attemptId);

    expect(await wait(someone({ ipAddress }))).toBe(0);
    expect(await wait(someone({ ipAddress }))).toBeGreaterThan(0);
  });

  it('stores neither the username nor a counter without expiry', async () => {
    const subject = someone();
    await wait(subject);

    expect(await client.keys(`*${subject.username}*`)).toEqual([]);
    const key = `sign-in-failures:ADMIN_WEB:ip:${String(subject.ipAddress)}`;
    expect(await client.pttl(key)).toBeGreaterThan(0);
  });
});
