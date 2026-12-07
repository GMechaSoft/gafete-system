import type { AdminApiComponents } from '@gafete/contracts';

/**
 * Prefix of every admin API call. The dev server (proxy.conf.json) and nginx in production
 * forward it to the admin API, so the browser talks to a single origin (ADR-011 §3).
 */
export const ADMIN_API_BASE_PATH = '/api';

/** Schemas of the admin API, generated from its OpenAPI document (@gafete/contracts). */
export type AdminApiSchemas = AdminApiComponents['schemas'];
