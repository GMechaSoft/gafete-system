import { HttpAppConfig } from '@adapters/http-common';

/**
 * Configuration of the public API process (internet-facing, ADR-009).
 * Validated at startup; add the variables this process needs here.
 */
export class PublicApiConfig extends HttpAppConfig {}
