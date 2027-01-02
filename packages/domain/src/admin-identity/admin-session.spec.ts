import { describe, expect, it } from 'vitest';
import {
  AdminSession,
  isRecentPasskeyVerification,
  type AdminSessionPolicy,
} from './admin-session.js';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
const policy: AdminSessionPolicy = {
  idleTimeoutMs: 30 * MINUTE,
  absoluteLifetimeMs: 30 * DAY,
  reauthenticationWindowMs: 5 * MINUTE,
};
const START = new Date('2026-12-28T15:00:00Z').getTime();
const after = (elapsedMs: number) => ({ now: () => new Date(START + elapsedMs), timeZone: 'UTC' });

const open = (keepSignedIn: boolean) =>
  AdminSession.open(
    { id: 'session-1', tokenHash: 'hash', adminUserId: 'user-1', keepSignedIn },
    policy,
    after(0),
  );

describe('AdminSession', () => {
  it('ends after the idle time when it is not kept (CA-55)', () => {
    const session = open(false);

    expect(session.isActive(policy, after(30 * MINUTE - 1))).toBe(true);
    expect(session.isActive(policy, after(30 * MINUTE))).toBe(false);
  });

  it('extends the idle time with use, up to the absolute lifetime', () => {
    const session = open(false);
    for (let elapsed = 0; elapsed < 30 * DAY; elapsed += 20 * MINUTE) {
      expect(session.isActive(policy, after(elapsed))).toBe(true);
      session.recordActivity(after(elapsed));
    }

    expect(session.isActive(policy, after(30 * DAY))).toBe(false);
  });

  it('survives inactivity when kept, until its absolute lifetime (CA-55)', () => {
    const session = open(true);

    expect(session.isActive(policy, after(30 * DAY - 1))).toBe(true);
    expect(session.isActive(policy, after(30 * DAY))).toBe(false);
  });

  it('stores activity at most once a minute (ADR-015 §3)', () => {
    const session = open(false);

    expect(session.recordActivity(after(MINUTE - 1))).toBe(false);
    expect(session.recordActivity(after(MINUTE))).toBe(true);
    expect(session.recordActivity(after(MINUTE + 1))).toBe(false);
  });

  it('allows sensitive actions only shortly after a passkey verification (CA-56)', () => {
    const { passkeyVerifiedAt } = open(true);

    expect(isRecentPasskeyVerification(passkeyVerifiedAt, policy, after(5 * MINUTE - 1))).toBe(
      true,
    );
    expect(isRecentPasskeyVerification(passkeyVerifiedAt, policy, after(5 * MINUTE))).toBe(false);
  });
});
