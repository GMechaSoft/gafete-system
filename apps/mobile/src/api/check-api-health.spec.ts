import { describe, expect, it } from 'vitest';
import { checkApiHealth } from './check-api-health';
import { createPublicApiClient } from './public-api-client';

function clientAnswering(respond: (request: Request) => Promise<Response>) {
  return createPublicApiClient('https://api.test', respond);
}

describe('checkApiHealth', () => {
  it('reports ok when /health answers ok', async () => {
    const requestedUrls: string[] = [];
    const client = clientAnswering((request) => {
      requestedUrls.push(request.url);
      return Promise.resolve(Response.json({ status: 'ok' }));
    });

    await expect(checkApiHealth(client)).resolves.toBe('ok');
    expect(requestedUrls).toEqual(['https://api.test/health']);
  });

  it('reports unreachable on an error status', async () => {
    const client = clientAnswering(() => Promise.resolve(new Response(null, { status: 503 })));

    await expect(checkApiHealth(client)).resolves.toBe('unreachable');
  });

  it('reports unreachable when the request fails', async () => {
    const client = clientAnswering(() => Promise.reject(new TypeError('Failed to fetch')));

    await expect(checkApiHealth(client)).resolves.toBe('unreachable');
  });
});
