import { WorkerOptions } from 'bullmq';

/**
 * Redis is billed per request, also when a worker finds no work. A new job
 * still wakes the worker at once; these only make it ask less often between jobs.
 */
export const QUIET_WORKER: Omit<WorkerOptions, 'connection'> = {
  drainDelay: 60, // seconds
  stalledInterval: 5 * 60_000,
};
