import { createHmac, timingSafeEqual } from 'node:crypto';

/** `__Host-` makes browsers demand `Secure`, `Path=/` and no `Domain` (ADR-015 §2). */
export const SESSION_COOKIE = '__Host-session';
/** Names that Angular's `HttpClient` uses by default (ADR-015 §6). */
export const XSRF_COOKIE = 'XSRF-TOKEN';
export const XSRF_HEADER = 'x-xsrf-token';

const COOKIE_ATTRIBUTES = { path: '/', secure: true, sameSite: 'strict' } as const;

interface CookieOptions {
  readonly path: string;
  readonly secure: boolean;
  readonly sameSite: 'strict';
  readonly httpOnly: boolean;
  readonly expires?: Date;
}

/** The part of Express's response that sets cookies. */
export interface CookieResponse {
  cookie(name: string, value: string, options: CookieOptions): unknown;
  clearCookie(name: string, options: CookieOptions): unknown;
}

export interface OpenedSession {
  readonly sessionToken: string;
  readonly keepSignedIn: boolean;
  readonly expiresAt: Date;
}

/** Without "Keep me signed in" the cookies end with the browser (CA-55). */
export function setSessionCookies(
  response: CookieResponse,
  { sessionToken, keepSignedIn, expiresAt }: OpenedSession,
): void {
  const attributes = { ...COOKIE_ATTRIBUTES, ...(keepSignedIn ? { expires: expiresAt } : {}) };
  response.cookie(SESSION_COOKIE, sessionToken, { ...attributes, httpOnly: true });
  response.cookie(XSRF_COOKIE, xsrfTokenOf(sessionToken), { ...attributes, httpOnly: false });
}

export function clearSessionCookies(response: CookieResponse): void {
  response.clearCookie(SESSION_COOKIE, { ...COOKIE_ATTRIBUTES, httpOnly: true });
  response.clearCookie(XSRF_COOKIE, { ...COOKIE_ATTRIBUTES, httpOnly: false });
}

export function readSessionToken(cookieHeader: string | undefined): string | undefined {
  const prefix = `${SESSION_COOKIE}=`;
  const cookie = cookieHeader
    ?.split(';')
    .map((pair) => pair.trim())
    .find((pair) => pair.startsWith(prefix));
  return cookie === undefined || cookie === prefix ? undefined : cookie.slice(prefix.length);
}

/**
 * Derived from the session, so a cookie planted by someone else never matches, and there is
 * nothing more to store. It reveals nothing about the session token.
 */
export function xsrfTokenOf(sessionToken: string): string {
  return createHmac('sha256', sessionToken).update('xsrf').digest('base64url');
}

export function isXsrfTokenOf(sessionToken: string, candidate: unknown): boolean {
  if (typeof candidate !== 'string') return false;
  const expected = Buffer.from(xsrfTokenOf(sessionToken));
  const received = Buffer.from(candidate);
  return expected.length === received.length && timingSafeEqual(expected, received);
}
