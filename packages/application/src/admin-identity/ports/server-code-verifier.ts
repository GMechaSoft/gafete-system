/**
 * Proof of control of the server (ADR-014 §1): a secret from its private configuration.
 * Implementations never log or return it.
 */
export interface ServerCodeVerifier {
  /** False when the server has no code: then neither the wizard nor recovery exists. */
  readonly isConfigured: boolean;

  /** Constant-time comparison; always false without a configured code. */
  matches(serverCode: string): boolean;
}

export const SERVER_CODE_VERIFIER = Symbol('ServerCodeVerifier');
