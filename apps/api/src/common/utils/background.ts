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
