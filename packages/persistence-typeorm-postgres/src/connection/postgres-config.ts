import { IsInt, IsUrl, Max, Min } from 'class-validator';

/** PostgreSQL connection settings, validated at startup with the process's own (ADR-019). */
export class PostgresConfig {
  /**
   * `postgres://user:password@host:port/database`, with reserved characters in the user and
   * password percent-encoded. TLS is set with `sslmode` (e.g. `?sslmode=verify-full`).
   */
  @IsUrl({ protocols: ['postgres', 'postgresql'], require_tld: false, require_protocol: true })
  DATABASE_URL!: string;

  /** Maximum connections in this process's pool. */
  @IsInt()
  @Min(1)
  @Max(100)
  DATABASE_POOL_SIZE: number = 10;
}
