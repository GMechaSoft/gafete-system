import { CLOCK, type Clock } from '@core/domain';
import { Inject, Injectable } from '@nestjs/common';
import { AUDIT_PUBLISHER, type AuditPublisher } from '../sdk/ports/audit-publisher.js';
import { ID_GENERATOR, type IdGenerator } from '../sdk/ports/id-generator.js';
import type { AdminIdentityAuditEvent } from './admin-identity-audit-events.js';

/** Publishes the audit events of the administrative accounts, always after commit (ADR-004). */
@Injectable()
export class AdminIdentityAudit {
  constructor(
    @Inject(AUDIT_PUBLISHER) private readonly publisher: AuditPublisher,
    @Inject(ID_GENERATOR) private readonly ids: IdGenerator,
    @Inject(CLOCK) private readonly clock: Clock,
  ) {}

  /** `details` never carries passwords, tokens, the server code or what a stranger typed. */
  record(
    type: AdminIdentityAuditEvent,
    ipAddress: string | undefined,
    details: Readonly<Record<string, unknown>>,
  ): void {
    this.publisher.publish({
      eventId: this.ids.newId(),
      type,
      occurredAt: this.clock.now(),
      origin: 'server',
      details: { ...details, ...(ipAddress === undefined ? {} : { ipAddress }) },
    });
  }
}
