import { RuntimeConfig } from '@adapters/runtime-common';

/**
 * Configuration of the audit worker process (ADR-004, ADR-009). Validated at startup
 * together with the configuration of the adapters it composes.
 */
export class WorkerAuditConfig extends RuntimeConfig {}
