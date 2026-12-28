/**
 * The machine's clock with the deployment's time zone. It satisfies the core's `Clock` port
 * by shape: this package imports no layer (ADR-009 §4).
 */
export class SystemClock {
  constructor(readonly timeZone: string) {}

  now(): Date {
    return new Date();
  }
}
