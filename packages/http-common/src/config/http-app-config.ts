import { RuntimeConfig } from '@adapters/runtime-common';
import { Transform } from 'class-transformer';
import { IsInt, IsUrl, Max, Min } from 'class-validator';

/**
 * Environment variables every HTTP process needs, on top of `RuntimeConfig`. Each API
 * extends it with its own. Defaults apply only when the variable is absent.
 */
export class HttpAppConfig extends RuntimeConfig {
  @IsInt()
  @Min(1)
  @Max(65_535)
  PORT!: number;

  /**
   * Reverse proxies in front of the process (e.g. 1 behind nginx). The client address is read
   * from that many `X-Forwarded-For` entries; with 0 the header is ignored, so nobody can
   * forge their address.
   */
  @IsInt()
  @Min(0)
  @Max(10)
  TRUSTED_PROXY_HOPS: number = 0;

  /**
   * Comma-separated browser origins allowed by CORS. Empty disables CORS: native apps
   * and same-origin web apps (behind the nginx proxy) do not need it.
   */
  @Transform(({ value }: { value: unknown }) => parseList(value))
  @IsUrl(
    { require_tld: false, require_protocol: true, protocols: ['http', 'https'] },
    { each: true },
  )
  CORS_ALLOWED_ORIGINS: string[] = [];
}

function parseList(value: unknown): unknown {
  if (typeof value !== 'string') return value;
  return value
    .split(',')
    .map((entry) => entry.trim())
    .filter((entry) => entry.length > 0);
}
