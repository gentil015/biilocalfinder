import { Logger } from '@nestjs/common';

/**
 * Runs a startup task without making startup wait for it.
 *
 * On serverless hosting the API starts many times a day. When Redis or the
 * database is slow or refuses a connection, an awaited task keeps the whole API
 * from answering, and an uncaught failure stops the process. Only for work that
 * may finish later or be repeated safely; the failure is always logged.
 */
export function runInBackground(logger: Logger, label: string, task: () => Promise<unknown>): void {
  Promise.resolve()
    .then(task)
    .catch((error: unknown) => {
      logger.error(`${label} failed: ${error instanceof Error ? error.message : String(error)}`);
    });
}

/**
 * Keeps Vercel awake until this work is finished; it pauses the API after an
 * answer. The same as `waitUntil` in @vercel/functions, and does nothing on
 * other hosts.
 */
export function keepAwake(work: Promise<unknown>): void {
  const context = (globalThis as any)[Symbol.for('@vercel/request-context')]?.get?.();
  context?.waitUntil?.(work);
}
