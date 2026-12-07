import type { PublicApiPaths } from '@gafete/contracts';
import createClient, { type Client } from 'openapi-fetch';

/** Client of the public API: paths, parameters and bodies are typed by @gafete/contracts. */
export type PublicApiClient = Client<PublicApiPaths>;

export function createPublicApiClient(
  baseUrl: string,
  fetchRequest?: (request: Request) => Promise<Response>,
): PublicApiClient {
  return createClient<PublicApiPaths>({ baseUrl, fetch: fetchRequest });
}
