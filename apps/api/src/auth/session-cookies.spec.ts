import type { Response } from 'express';
import { setSessionCookies } from './session-cookies';

describe('login cookies', () => {
  const env = process.env;
  afterEach(() => {
    process.env = env;
  });

  const optionsWith = (values: Record<string, string>) => {
    process.env = { ...env, NODE_ENV: 'development', ...values };
    const cookie = jest.fn();
    setSessionCookies({ cookie } as unknown as Response, { accessToken: 'a', refreshToken: 'r' }, 'c');
    return cookie.mock.calls.map(([, , options]) => ({ secure: options.secure, sameSite: options.sameSite }));
  };

  it('are not sent by other websites to the live API', () => {
    for (const options of optionsWith({ VERCEL: '1', VERCEL_ENV: 'production' })) {
      expect(options).toEqual({ secure: true, sameSite: 'lax' });
    }
  });

  it('still work between preview websites', () => {
    for (const options of optionsWith({ VERCEL: '1', VERCEL_ENV: 'preview' })) {
      expect(options).toEqual({ secure: true, sameSite: 'none' });
    }
  });
});
