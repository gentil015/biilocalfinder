import { Injectable, Logger, OnApplicationBootstrap, OnModuleDestroy } from '@nestjs/common';
import { PrismaService } from '../../prisma/prisma.service';

const MINUTE = 60_000;
const DAY = 24 * 60 * MINUTE;

type Schedule = { everyMinutes: number } | { dailyAtUtc: `${number}:${number}` };
type Task = { schedule: Schedule; run: () => Promise<unknown>; running: boolean };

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

  constructor(private prisma: PrismaService) {}

  /** Call from `onModuleInit`. */
  register(name: string, schedule: Schedule, run: () => Promise<unknown>) {
    this.tasks.set(name, { schedule, run, running: false });
  }

  onApplicationBootstrap() {
    if (process.env.NODE_ENV === 'test') return;
    // Neither startup nor a request waits for these jobs.
    void this.runDue();
    this.timer = setInterval(() => void this.runDue(), MINUTE);
    this.timer.unref();
  }

  onModuleDestroy() {
    clearInterval(this.timer);
  }

  async runDue(now = new Date()) {
    try {
      const saved = await this.prisma.scheduledTask.findMany();
      const lastRun = new Map(saved.map((row) => [row.name, row.lastRunAt]));
      const due = [...this.tasks].filter(([name, task]) => {
        const last = lastRun.get(name);
        return !task.running && (!last || last <= dueBefore(task.schedule, now));
      });
      await Promise.all(due.map(([name, task]) => this.run(name, task, now)));
    } catch (error) {
      this.logger.error(`Could not check the timed jobs: ${(error as Error).message}`);
    }
  }

  private async run(name: string, task: Task, now: Date) {
    task.running = true;
    try {
      if (await this.claim(name, dueBefore(task.schedule, now), now)) await task.run();
    } catch (error) {
      this.logger.error(`Timed job ${name} failed: ${(error as Error).message}`);
    } finally {
      task.running = false;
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
