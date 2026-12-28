import type { Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { RedisPasskeyChallengeStore } from './redis-passkey-challenge-store.js';

const registration = { challenge: 'Y2hhbGxlbmdl', userId: 'user-1', username: 'ana' };

describe('RedisPasskeyChallengeStore', () => {
  it('stores with a TTL and consumes once', async () => {
    const values = new Map<string, string>();
    const set = vi.fn((key: string, value: string) => {
      values.set(key, value);
      return Promise.resolve('OK');
    });
    const getdel = vi.fn((key: string) => {
      const value = values.get(key) ?? null;
      values.delete(key);
      return Promise.resolve(value);
    });
    const store = new RedisPasskeyChallengeStore({ set, getdel } as unknown as Redis);

    await store.save('registration-1', registration, 300);

    expect(set).toHaveBeenCalledWith(
      'passkey-registration:registration-1',
      expect.any(String),
      'EX',
      300,
    );
    expect(await store.consume('registration-1')).toEqual(registration);
    expect(await store.consume('registration-1')).toBeNull();
  });
});
