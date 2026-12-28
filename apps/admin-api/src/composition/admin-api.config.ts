import { HttpAppConfig } from '@adapters/http-common';
import { Transform } from 'class-transformer';
import { IsOptional, IsString, Matches } from 'class-validator';

/** An origin without path: HTTPS, or plain HTTP on localhost for development (ADR-013 §5). */
const ADMIN_WEB_ORIGIN = /^(?:https:\/\/[a-z0-9.-]+|http:\/\/localhost)(?::\d{1,5})?$/;

/**
 * Configuration of the admin API process (internal network only, ADR-009).
 * Validated at startup; add the variables this process needs here.
 */
export class AdminApiConfig extends HttpAppConfig {
  /**
   * Origin of the admin web app. Its domain is the WebAuthn RP ID: changing it invalidates
   * every registered passkey (ADR-013 §5).
   */
  @Matches(ADMIN_WEB_ORIGIN)
  ADMIN_WEB_ORIGIN!: string;

  /**
   * Secret that proves control of the server (ADR-014 §1). Absent or empty: neither the
   * first-Administrator wizard nor recovery exists.
   */
  @Transform(({ value }: { value: unknown }) => (value === '' ? undefined : value))
  @IsOptional()
  @IsString()
  SERVER_CODE?: string;
}
