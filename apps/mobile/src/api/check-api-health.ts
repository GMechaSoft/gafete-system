import type { PublicApiClient } from './public-api-client';

export type ApiHealth = 'ok' | 'unreachable';

/** Whether the public API answers `/health`; any failure, network included, is `unreachable`. */
export async function checkApiHealth(client: PublicApiClient): Promise<ApiHealth> {
  try {
    const { data: health } = await client.GET('/health');
    return health?.status === 'ok' ? 'ok' : 'unreachable';
  } catch {
    return 'unreachable';
  }
}
