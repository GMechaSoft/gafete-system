import { describe, expect, it } from 'vitest';
import { AppConfigError, readAppConfig } from './app-config';

describe('readAppConfig', () => {
  it('reads the API URL without a trailing slash', () => {
    expect(readAppConfig({ VITE_API_URL: 'https://api.example.com/' })).toEqual({
      apiUrl: 'https://api.example.com',
    });
  });

  it.each([undefined, '', '   ', 'api.example.com', 'ftp://api.example.com'])(
    'rejects %j naming the variable, never the value',
    (apiUrl) => {
      expect(() => readAppConfig({ VITE_API_URL: apiUrl })).toThrow(
        new AppConfigError('VITE_API_URL must be an absolute http(s) URL'),
      );
    },
  );
});
