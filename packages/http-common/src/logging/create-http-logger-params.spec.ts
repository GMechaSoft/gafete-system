import type { IncomingMessage, ServerResponse } from 'node:http';
import { describe, expect, it } from 'vitest';
import { assignCorrelationId, createHttpLoggerParams } from './create-http-logger-params.js';

function exchange(requestId?: string): {
  request: IncomingMessage;
  response: ServerResponse;
  sent: Map<string, unknown>;
} {
  const sent = new Map<string, unknown>();
  const request = {
    headers: requestId === undefined ? {} : { 'x-request-id': requestId },
  } as IncomingMessage;
  const response = {
    setHeader: (name: string, value: unknown) => sent.set(name, value),
  } as unknown as ServerResponse;
  return { request, response, sent };
}

describe('assignCorrelationId', () => {
  it('reuses a well-formed incoming id and echoes it', () => {
    const { request, response, sent } = exchange('proxy-request-0001');

    expect(assignCorrelationId(request, response)).toBe('proxy-request-0001');
    expect(sent.get('x-request-id')).toBe('proxy-request-0001');
  });

  it.each(['short', 'x'.repeat(65), 'line\nbreak-injection', '<script>alert(1)</script>'])(
    'replaces an unsafe incoming id (%j) with a fresh UUID',
    (incoming) => {
      const { request, response } = exchange(incoming);

      expect(assignCorrelationId(request, response)).toMatch(/^[0-9a-f-]{36}$/);
    },
  );

  it('creates an id when none is sent', () => {
    const { request, response } = exchange();

    expect(assignCorrelationId(request, response)).toMatch(/^[0-9a-f-]{36}$/);
  });
});

describe('createHttpLoggerParams', () => {
  it('redacts credentials, cookies and secrets', () => {
    const params = createHttpLoggerParams({ level: 'info', pretty: false });
    const pinoHttp = params.pinoHttp as { redact: { paths: string[] }; transport?: unknown };

    expect(pinoHttp.redact.paths).toEqual(
      expect.arrayContaining([
        'req.headers.authorization',
        'req.headers.cookie',
        '*.password',
        '*.code',
      ]),
    );
    expect(pinoHttp.transport).toBeUndefined();
  });

  it('uses pino-pretty only when asked', () => {
    const params = createHttpLoggerParams({ level: 'debug', pretty: true });

    expect((params.pinoHttp as { transport: { target: string } }).transport.target).toContain(
      'pino-pretty',
    );
  });
});
