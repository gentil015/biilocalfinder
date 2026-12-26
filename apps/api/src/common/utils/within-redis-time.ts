const ANSWER_WITHIN = 2_500;
const PAUSE = 60_000;
let pausedUntil = 0;

/**
 * Rejects when Redis does not answer in time. At its request limit Redis also
 * refuses the first command of a connection, and the client then waits for
 * ever: without this, a sign-up would never end. After one timeout Redis is
 * left alone for a minute, so the next requests do not wait as well.
 */
export async function withinRedisTime<T>(work: () => Promise<T>, ms = ANSWER_WITHIN): Promise<T> {
  if (Date.now() < pausedUntil) throw new Error('Redis is not answering');
  let timer: NodeJS.Timeout | undefined;
  const answer = (async () => work())();
  answer.catch(() => undefined); // It may still fail after the timeout.
  try {
    return await Promise.race([
      answer,
      new Promise<never>((_, reject) => {
        timer = setTimeout(() => {
          pausedUntil = Date.now() + PAUSE;
          reject(new Error('Redis did not answer in time'));
        }, ms);
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
