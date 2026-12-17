import { describe, expect, it } from 'vitest';
import { UuidV7IdGenerator } from './uuid-v7-id-generator.js';

const UUID_V7 = /^[0-9a-f]{8}-[0-9a-f]{4}-7[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

/** The first 48 bits: Unix time in milliseconds. */
function timestampOf(id: string): number {
  return Number.parseInt(id.replaceAll('-', '').slice(0, 12), 16);
}

describe('UuidV7IdGenerator', () => {
  it('creates distinct UUIDv7 values led by the creation time', () => {
    const generator = new UuidV7IdGenerator();
    const before = Date.now();
    const ids = Array.from({ length: 100 }, () => generator.newId());
    const after = Date.now();

    expect(ids.every((id) => UUID_V7.test(id))).toBe(true);
    expect(new Set(ids).size).toBe(ids.length);
    // Ordered by millisecond; within one millisecond the random bits decide.
    const timestamps = ids.map(timestampOf);
    expect([...timestamps].sort((earlier, later) => earlier - later)).toEqual(timestamps);
    expect(timestamps[0]).toBeGreaterThanOrEqual(before);
    expect(timestamps.at(-1)).toBeLessThanOrEqual(after);
  });
});
