import { describe, expect, it } from 'vitest';
import { startOfNextDay } from './start-of-next-day.js';

describe('startOfNextDay', () => {
  it.each([
    // Bogota is UTC-5 all year: the day ends at 05:00 UTC.
    ['2026-12-06T15:30:00Z', 'America/Bogota', '2026-12-07T05:00:00.000Z'],
    // 23:59 local time is still the same day.
    ['2026-12-07T04:59:00Z', 'America/Bogota', '2026-12-07T05:00:00.000Z'],
    // 00:00 local time already belongs to the next day.
    ['2026-12-07T05:00:00Z', 'America/Bogota', '2026-12-08T05:00:00.000Z'],
    ['2026-12-06T23:30:00Z', 'UTC', '2026-12-07T00:00:00.000Z'],
  ])('ends the day of %s in %s at %s', (instant, timeZone, expected) => {
    expect(startOfNextDay(new Date(instant), timeZone).toISOString()).toBe(expected);
  });

  it('handles a day that starts at 01:00 because of a daylight saving change at midnight', () => {
    // Chile moves its clocks from 00:00 to 01:00 on 2026-09-06.
    const nextDayStart = startOfNextDay(new Date('2026-09-05T12:00:00Z'), 'America/Santiago');

    expect(nextDayStart.toISOString()).toBe('2026-09-06T04:00:00.000Z');
  });

  it.each([
    [new Date(Number.NaN), 'UTC'],
    [new Date('2026-12-06T12:00:00Z'), 'Not/A_Zone'],
  ])('rejects %s in %s', (instant, timeZone) => {
    expect(() => startOfNextDay(instant, timeZone)).toThrow(RangeError);
  });
});
