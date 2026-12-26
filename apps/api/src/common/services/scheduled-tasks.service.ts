import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';
import { keepAwake } from '../utils/background';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;
/** A job that takes longer is stuck and must not block the others. */
const MAX_RUN_TIME = 2 * MINUTE;

type Schedule = { everyMinutes: number } | { dailyAtUtc: `${number}:${number}` };
type Task = { schedule: Schedule; run: () => Promise<unknown> };

/** A task that last ran before this moment is due. */
export function dueBefore(schedule: Schedule, now: Date): Date {
  if ('everyMinutes' in schedule) return new Date(now.getTime() - schedule.everyMinutes * MINUTE);
  const [hours, minutes] = schedule.dailyAtUtc.split(':').map(Number);
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate(), hours, minutes);
  return new Date(today <= now.getTime() ? today : today - DAY);
}

/**
 * Runs timed jobs. The times are kept in the database, not in Redis: a Redis
 * worker asks for work all the time, and that used up the monthly requests.
 * Several API copies may run; each run is claimed by one of them. A job can be
 * late when no copy is awake, so jobs must look for all work that is due.
 */
@Injectable()
export class ScheduledTasksService implements OnApplicationBootstrap, OnModuleDestroy {
  private readonly logger = new Logger(ScheduledTasksService.name);
  private readonly tasks = new Map<string, Task>();
  private timer?: NodeJS.Timeout;
  private checking?: Promise<void>;
  private checkedAt = 0;

  constructor(private prisma: PrismaService) {}

  /** Call from `onModuleInit`. */
  register(name: string, schedule: Schedule, run: () => Promise<unknown>) {
    this.tasks.set(name, { schedule, run });
  }

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    this.timer = setInterval(() => void this.check(), MINUTE);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  /**
   * Called on each request, which does not wait for it. Vercel pauses the API
   * after an answer; `waitUntil` keeps it awake until the jobs are finished.
   */
  onRequest() {
    if (this.checking || Date.now() - this.checkedAt >= MINUTE) keepAwake(this.check());
  }

  private check() {
    this.checking ??= this.runDue().finally(() => {
      this.checkedAt = Date.now();
      this.checking = undefined;
    });
    return this.checking;
  }

  /** One job at a time, so visitors always find a free database connection. */
  async runDue(now = new Date()) {
    try {
      const saved = await this.prisma.scheduledTask.findMany();
      const lastRun = new Map(saved.map((row) => [row.name, row.lastRunAt]));
      for (const [name, task] of this.tasks) {
        const before = dueBefore(task.schedule, now);
        const last = lastRun.get(name);
        if (last && last > before) continue;
        if (await this.claim(name, before, now)) await this.run(name, task, now, last);
      }
    } catch (error) {
      this.logger.error(`Could not check the timed jobs: ${(error as Error).message}`);
    }
  }

  private async run(name: string, task: Task, now: Date, last = new Date(0)) {
    let timer: NodeJS.Timeout | undefined;
    try {
      await Promise.race([
        task.run(),
        new Promise((_, reject) => {
          timer = setTimeout(() => reject(new Error('It took too long')), MAX_RUN_TIME);
        }),
      ]);
    } catch (error) {
      this.logger.error(`Timed job ${name} failed and will be tried again: ${(error as Error).message}`);
      await this.prisma.scheduledTask.updateMany({ where: { name, lastRunAt: now }, data: { lastRunAt: last } });
    } finally {
      clearTimeout(timer);
    }
  }

  /** True for only one of the API copies. */
  private async claim(name: string, before: Date, now: Date) {
    const moved = await this.prisma.scheduledTask.updateMany({
      where: { name, lastRunAt: { lte: before } },
      data: { lastRunAt: now },
    });
    if (moved.count > 0) return true;
    const first = await this.prisma.scheduledTask.createMany({ data: [{ name, lastRunAt: now }], skipDuplicates: true });
    return first.count > 0;
  }
}
