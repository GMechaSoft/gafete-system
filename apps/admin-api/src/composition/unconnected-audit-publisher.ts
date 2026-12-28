import type { AuditEvent, AuditPublisher } from '@core/application';
import { Logger } from '@nestjs/common';

/**
 * Stands in for the RabbitMQ publisher until the audit pipeline exists (RF-09, issue #33):
 * every event is reported as dropped, with its id and type only (ADR-004).
 */
export class UnconnectedAuditPublisher implements AuditPublisher {
  readonly #logger = new Logger('AuditPublisher');

  publish({ eventId, type }: AuditEvent): void {
    this.#logger.warn({ eventId, type }, 'Audit event dropped: no broker is connected yet.');
  }

  publishConfirmed(): Promise<void> {
    return Promise.reject(new Error('No audit broker is connected yet.'));
  }
}
