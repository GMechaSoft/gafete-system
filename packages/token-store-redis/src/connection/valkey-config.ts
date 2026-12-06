import { IsUrl } from 'class-validator';

/** Valkey connection settings, validated at startup with the process's own (ADR-019). */
export class ValkeyConfig {
  /**
   * `redis://[user]:password@host:port/database`, or `rediss://` for TLS (ADR-003). Reserved
   * characters in the password are percent-encoded.
   */
  @IsUrl({ protocols: ['redis', 'rediss'], require_tld: false, require_protocol: true })
  VALKEY_URL!: string;
}
