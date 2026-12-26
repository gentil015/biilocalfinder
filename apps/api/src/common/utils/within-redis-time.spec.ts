import { withinRedisTime } from './within-redis-time';

it('gives up on a silent Redis and then leaves it alone for a while', async () => {
  await expect(withinRedisTime(async () => 1)).resolves.toBe(1);
  await expect(withinRedisTime(() => Promise.reject(new Error('limit')))).rejects.toThrow('limit');
  await expect(withinRedisTime(() => new Promise(() => undefined), 5)).rejects.toThrow('in time');

  const next = jest.fn();
  await expect(withinRedisTime(next)).rejects.toThrow('not answering');
  expect(next).not.toHaveBeenCalled();
});
