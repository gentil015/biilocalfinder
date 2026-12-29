import { isAllowedOrigin } from './cors';

describe('isAllowedOrigin in production', () => {
  const env = process.env;
  beforeEach(() => {
    process.env = { ...env, NODE_ENV: 'production', CORS_ORIGIN: 'https://bii.example', ALLOW_VERCEL_PREVIEWS: 'true' };
    delete process.env.VERCEL_PREVIEW_PREFIX;
  });
  afterAll(() => {
    process.env = env;
  });

  it('allows configured origins and non-browser clients only', () => {
    expect(isAllowedOrigin('https://bii.example')).toBe(true);
    expect(isAllowedOrigin(undefined)).toBe(true);
    expect(isAllowedOrigin('https://evil.example')).toBe(false);
  });

  it('never allows arbitrary vercel.app sites', () => {
    expect(isAllowedOrigin('https://attacker.vercel.app')).toBe(false);
    process.env.VERCEL_PREVIEW_PREFIX = 'bii-web-';
    expect(isAllowedOrigin('https://bii-web-git-main.vercel.app')).toBe(true);
    expect(isAllowedOrigin('https://attacker.vercel.app')).toBe(false);
    expect(isAllowedOrigin('https://bii-web-x.vercel.app.evil.com')).toBe(false);
    expect(isAllowedOrigin('http://bii-web-x.vercel.app')).toBe(false);
  });

  it('always allows our website and the address the Android chat sends', () => {
    delete process.env.CORS_ORIGIN;
    expect(isAllowedOrigin('https://biilocalfinder.com')).toBe(true);
    expect(isAllowedOrigin('https://www.biilocalfinder.com')).toBe(true);
    expect(isAllowedOrigin('https://api.biilocalfinder.com')).toBe(true);
    expect(isAllowedOrigin('https://biilocalfinder.com.evil.example')).toBe(false);
    expect(isAllowedOrigin('http://biilocalfinder.com')).toBe(false);
  });

  it('stays closed on Vercel when NODE_ENV is wrong or missing', () => {
    process.env.VERCEL = '1';
    for (const value of ['development', undefined]) {
      if (value) process.env.NODE_ENV = value;
      else delete process.env.NODE_ENV;
      expect(isAllowedOrigin('https://evil.example')).toBe(false);
      expect(isAllowedOrigin('null')).toBe(false);
      expect(isAllowedOrigin('http://localhost:3000')).toBe(false);
    }
  });

  it('is open on a developer computer', () => {
    process.env.NODE_ENV = 'development';
    delete process.env.VERCEL;
    expect(isAllowedOrigin('http://localhost:3000')).toBe(true);
  });
});
