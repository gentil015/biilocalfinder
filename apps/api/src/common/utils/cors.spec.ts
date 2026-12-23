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
});
