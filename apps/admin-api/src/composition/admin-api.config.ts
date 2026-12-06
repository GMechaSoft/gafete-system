import { HttpAppConfig } from '@adapters/http-common';

/**
 * Configuration of the admin API process (internal network only, ADR-009).
 * Validated at startup; add the variables this process needs here.
 */
export class AdminApiConfig extends HttpAppConfig {}
