import { describe, expect, it, vi } from 'vitest';
import {
  clearSessionCookies,
  isXsrfTokenOf,
  readSessionToken,
  setSessionCookies,
  xsrfTokenOf,
} from './session-cookies.js';

const expiresAt = new Date('2027-01-27T15:00:00Z');
const attributes = { path: '/', secure: true, sameSite: 'strict' };

describe('session cookies (ADR-015 §2, §6)', () => {
  it('hides the session from scripts and ends with the browser by default (CA-55)', () => {
    const response = { cookie: vi.fn(), clearCookie: vi.fn() };

    setSessionCookies(response, { sessionToken: 'token', keepSignedIn: false, expiresAt });

    expect(response.cookie.mock.calls).toEqual([
      ['__Host-session', 'token', { ...attributes, httpOnly: true }],
      ['XSRF-TOKEN', xsrfTokenOf('token'), { ...attributes, httpOnly: false }],
    ]);
  });

  it('persists up to the absolute lifetime when kept', () => {
    const response = { cookie: vi.fn(), clearCookie: vi.fn() };

    setSessionCookies(response, { sessionToken: 'token', keepSignedIn: true, expiresAt });

    expect(response.cookie.mock.calls[0]?.[2]).toEqual({
      ...attributes,
      httpOnly: true,
      expires: expiresAt,
    });
  });

  it('clears both cookies with the attributes __Host- requires', () => {
    const response = { cookie: vi.fn(), clearCookie: vi.fn() };

    clearSessionCookies(response);

    expect(response.clearCookie.mock.calls).toEqual([
      ['__Host-session', { ...attributes, httpOnly: true }],
      ['XSRF-TOKEN', { ...attributes, httpOnly: false }],
    ]);
  });

  it.each([
    [undefined, undefined],
    ['other=1', undefined],
    ['__Host-session=', undefined],
    ['not__Host-session=fake', undefined],
    ['other=1; __Host-session=token; XSRF-TOKEN=2', 'token'],
  ])('reads %j as %j', (header, sessionToken) => {
    expect(readSessionToken(header)).toBe(sessionToken);
  });

  it('accepts only the XSRF token of its own session', () => {
    expect(isXsrfTokenOf('token', xsrfTokenOf('token'))).toBe(true);
    for (const candidate of [xsrfTokenOf('another'), 'token', '', undefined, ['a']]) {
      expect(isXsrfTokenOf('token', candidate)).toBe(false);
    }
  });
});
