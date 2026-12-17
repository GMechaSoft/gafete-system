/** Where an audit event was produced (ADR-004). Device events are untrusted claims. */
export type AuditEventOrigin = 'server' | 'device';

/**
 * Auditable fact sent to the broker. The shape is intentionally small; it grows
 * with the first audited use cases. Never carry verification codes or secrets.
 */
export interface AuditEvent {
  /** UUIDv7 used for correlation and de-duplication (ADR-010). */
  readonly eventId: string;
  readonly type: string;
  readonly occurredAt: Date;
  readonly origin: AuditEventOrigin;
  readonly details?: Readonly<Record<string, unknown>>;
}

/** Publishes audit events to the broker (ADR-004). */
export interface AuditPublisher {
  /**
   * Fire-and-forget, called after commit. It never throws and never delays the
   * business operation; failures are retried in the background and counted.
   */
  publish(event: AuditEvent): void;

  /**
   * Resolves once the broker confirms every event and rejects otherwise. Used where
   * publishing is the operation itself (device event ingestion: 202 or 503).
   */
  publishConfirmed(events: readonly AuditEvent[]): Promise<void>;
}

export const AUDIT_PUBLISHER = Symbol('AuditPublisher');
