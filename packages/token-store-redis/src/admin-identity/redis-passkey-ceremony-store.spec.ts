import type { Redis } from 'ioredis';
import { describe, expect, it, vi } from 'vitest';
import { RedisPasskeyCeremonyStore } from './redis-passkey-ceremony-store.js';

const ceremony = { challenge: 'Y2hhbGxlbmdl', userId: 'user-1', username: 'ana' };

describe('RedisPasskeyCeremonyStore', () => {
  it('stores with a TTL and consumes once, only for its purpose', async () => {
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
    const store = new RedisPasskeyCeremonyStore({ set, getdel } as unknown as Redis);

    await store.save('SETUP', 'ceremony-1', ceremony, 300);

    expect(set).toHaveBeenCalledWith(
      'passkey-ceremony:SETUP:ceremony-1',
      expect.any(String),
      'EX',
      300,
    );
    expect(await store.consume('SIGN_IN', 'ceremony-1')).toBeNull();
    expect(await store.consume('SETUP', 'ceremony-1')).toEqual(ceremony);
    expect(await store.consume('SETUP', 'ceremony-1')).toBeNull();
  });
});
