import { LiveCheck } from '@/src/features/messaging/live-check';

const at = (seconds: number) => seconds * 1_000;

describe('when an open chat asks for news itself', () => {
  function steady() {
    const check = new LiveCheck();
    check.started(0);
    check.finished([], true, 0);
    return check;
  }

  it('asks each time without a connection or with something unsent', () => {
    expect(steady().due(false, false, at(4))).toBe(true);
    expect(steady().due(true, true, at(4))).toBe(true);
  });

  it('asks every 20 seconds while the connection works', () => {
    const check = steady();
    expect([4, 8, 12, 16, 20].map((time) => check.due(true, false, at(time)))).toEqual([false, false, false, false, true]);
  });

  it('allows the connection to be a moment later than the check', () => {
    const check = steady();
    check.started(at(20));
    check.finished(['m1'], true, at(20));
    check.heard('m1');
    expect(check.due(true, false, at(24))).toBe(false);
  });

  it('does not blame the connection for what came while it was away', () => {
    const check = steady();
    check.connected();
    check.started(at(20));
    check.finished(['m1'], true, at(20));
    expect(check.due(true, false, at(24))).toBe(false);
  });

  it('stays quick after a missed message', () => {
    const check = steady();
    check.started(at(20));
    check.finished(['m1'], true, at(20));
    expect(check.due(true, false, at(24))).toBe(true);
    check.started(at(24));
    check.finished([], true, at(24));
    expect(check.due(true, false, at(28))).toBe(true);
  });
});
