import { faultPage, reportFault, watchFaults } from '@/src/services/faults';

describe('fault reports', () => {
  const fetchMock = jest.fn().mockResolvedValue({ ok: true });
  const dev = (globalThis as any).__DEV__;
  beforeAll(() => {
    (globalThis as any).__DEV__ = false;
    (globalThis as any).fetch = fetchMock;
  });
  afterAll(() => {
    (globalThis as any).__DEV__ = dev;
  });

  it('sends a real fault once, with its page', () => {
    faultPage('/search');
    reportFault(new TypeError('x is not a function'));
    reportFault(new TypeError('x is not a function'));
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(JSON.parse(fetchMock.mock.calls[0][1].body)).toMatchObject({ source: 'APP', message: 'TypeError: x is not a function', page: '/search' });
  });

  it('is quiet about a weak connection, and stops after a few', () => {
    fetchMock.mockClear();
    reportFault(new TypeError('Network request failed'));
    expect(fetchMock).not.toHaveBeenCalled();
    for (let i = 0; i < 20; i += 1) reportFault(new Error(`fault ${i}`));
    expect(fetchMock.mock.calls.length).toBeLessThanOrEqual(5);
  });

  it('keeps the normal handler of React Native', () => {
    const before = jest.fn();
    let handler: any = before;
    const old = (globalThis as any).ErrorUtils;
    (globalThis as any).ErrorUtils = { getGlobalHandler: () => handler, setGlobalHandler: (next: any) => (handler = next) };
    watchFaults();
    const error = new Error('boom');
    handler(error, true);
    expect(before).toHaveBeenCalledWith(error, true);
    (globalThis as any).ErrorUtils = old;
  });
});
