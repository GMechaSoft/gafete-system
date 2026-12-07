import { describe, expect, it } from 'vitest';
import { AppConfigError, readAppConfig } from './app-config';

describe('readAppConfig', () => {
  it('reads the API URL without a trailing slash', () => {
    expect(readAppConfig({ EXPO_PUBLIC_API_URL: 'http://192.168.1.10:3000/' })).toEqual({
      apiUrl: 'http://192.168.1.10:3000',
    });
  });

  it.each([undefined, '', '   ', '192.168.1.10:3000', 'exp://192.168.1.10:8081'])(
    'rejects %j naming the variable, never the value',
    (apiUrl) => {
      expect(() => readAppConfig({ EXPO_PUBLIC_API_URL: apiUrl })).toThrow(
        new AppConfigError('EXPO_PUBLIC_API_URL must be an absolute http(s) URL'),
      );
    },
  );
});
