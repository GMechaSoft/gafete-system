/**
 * What the creator of an account sees, once, in the creation response (ADR-012 §4). The
 * e-mail invitation adapter will add an `INVITATION_SENT` variant.
 */
export interface InitialAccessResult {
  readonly kind: 'TEMPORARY_PASSWORD';
  /** Shown only to the creator; never logged, audited or stored in plain text. */
  readonly temporaryPassword: string;
}

/** Initial access prepared for a new account, before the account is stored. */
export interface IssuedInitialAccess {
  /** Hash the account stores (ADR-018); the plain password exists only in `result`. */
  readonly passwordHash: string;
  readonly result: InitialAccessResult;
}

/**
 * Gives a new account (collaborator or administrative) its initial access (ADR-012). It
 * neither stores nor sends anything: the handler stores the hash with the account, inside
 * its unit of work.
 */
export interface InitialAccessProvisioner {
  issue(): Promise<IssuedInitialAccess>;
}

export const INITIAL_ACCESS_PROVISIONER = Symbol('InitialAccessProvisioner');
