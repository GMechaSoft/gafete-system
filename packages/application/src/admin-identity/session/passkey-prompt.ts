import { BusinessRuleViolationError } from '@core/domain';
import { AdminSessionErrorCodes } from '../admin-identity-errors.js';
import type { WebAuthnJson } from '../ports/passkey-verifier.js';

/** A passkey prompt inside an open session. */
export interface PasskeyPromptDto {
  /** Sent back with the browser's answer; valid once and for a few minutes. */
  readonly ceremonyId: string;
  readonly passkeyOptions: WebAuthnJson;
}

export interface PasskeyPromptAnswer {
  readonly ceremonyId: string;
  readonly passkeyResponse: WebAuthnJson;
}

// Business errors (422), not 401: the session is fine and only the prompt must be repeated.
export function passkeyChallengeExpired(): BusinessRuleViolationError {
  return new BusinessRuleViolationError(
    AdminSessionErrorCodes.PASSKEY_CHALLENGE_EXPIRED,
    'The passkey prompt is unknown, expired, used or of another session.',
  );
}

export function passkeyRejected(): BusinessRuleViolationError {
  return new BusinessRuleViolationError(
    AdminSessionErrorCodes.PASSKEY_REJECTED,
    'The passkey response could not be verified.',
  );
}
