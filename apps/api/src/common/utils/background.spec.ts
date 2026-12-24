import { Logger } from '@nestjs/common';
import { runInBackground } from './background';

const flush = () => new Promise((resolve) => setImmediate(resolve));

describe('runInBackground', () => {
  const logger = { error: jest.fn() } as unknown as Logger;
  beforeEach(() => jest.clearAllMocks());

  it('returns at once, even when the task never finishes', () => {
    expect(runInBackground(logger, 'Stuck', () => new Promise(() => undefined))).toBeUndefined();
  });

  it('logs a rejected task and a task that throws straight away', async () => {
    runInBackground(logger, 'A', async () => Promise.reject(new Error('no redis')));
    runInBackground(logger, 'B', () => {
      throw new Error('broken');
    });
    await flush();
    expect(logger.error).toHaveBeenCalledWith('A failed: no redis');
    expect(logger.error).toHaveBeenCalledWith('B failed: broken');
  });
});
