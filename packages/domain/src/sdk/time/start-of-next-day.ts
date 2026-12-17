/**
 * First instant of the calendar day that follows `instant` in `timeZone` (an IANA name).
 *
 * It implements "expires at the end of the day it was issued" (RF-11) as an exclusive bound:
 * the value is still valid while `now < startOfNextDay(issuedAt, timeZone)`. Temporal resolves
 * days of 23 or 25 hours and days that do not start at 00:00 (a daylight saving change at
 * midnight), which fixed offsets or `Date` arithmetic get wrong.
 *
 * @throws {RangeError} for an invalid date or an unknown time zone.
 */
export function startOfNextDay(instant: Date, timeZone: string): Date {
  const nextDayStart = Temporal.Instant.fromEpochMilliseconds(instant.getTime())
    .toZonedDateTimeISO(timeZone)
    .add({ days: 1 })
    .startOfDay();
  return new Date(nextDayStart.epochMilliseconds);
}
