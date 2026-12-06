/**
 * Source of the current time (port of finance-app's `IDateTimeProvider`).
 *
 * Every time-dependent rule (code TTL, rotation, the 5-minute window, password expiry)
 * receives it instead of calling `new Date()`, so tests control time.
 */
export interface Clock {
  /** The current instant. A `Date` is always an instant in UTC. */
  now(): Date;

  /**
   * IANA time zone configured for the deployment (e.g. `America/Bogota`). Rules that
   * depend on calendar days, such as "generated passwords expire at the end of the day"
   * (RF-11), use it instead of the server's local zone.
   */
  readonly timeZone: string;
}

export const CLOCK = Symbol('Clock');
