import { ScheduledTasksService, dueBefore } from './scheduled-tasks.service';

describe('dueBefore', () => {
  it('uses the last daily time that has passed', () => {
    const at = (iso: string) => dueBefore({ dailyAtUtc: '02:00' }, new Date(iso)).toISOString();
    expect(at('2026-12-26T14:00:00Z')).toBe('2026-12-26T02:00:00.000Z');
    expect(at('2026-12-26T01:59:00Z')).toBe('2026-12-25T02:00:00.000Z');
  });
});

describe('ScheduledTasksService', () => {
  const now = new Date('2026-12-26T14:00:00Z');

  /** Behaves like the table, shared by several API copies. */
  function table() {
    const rows = new Map<string, Date>();
    return {
      scheduledTask: {
        findMany: async () => [...rows].map(([name, lastRunAt]) => ({ name, lastRunAt })),
        updateMany: async ({ where, data }: any) => {
          const last = rows.get(where.name);
          const matches = last && (where.lastRunAt.lte ? last <= where.lastRunAt.lte : +last === +where.lastRunAt);
          if (!matches) return { count: 0 };
          rows.set(where.name, data.lastRunAt);
          return { count: 1 };
        },
        createMany: async ({ data }: any) => {
          if (rows.has(data[0].name)) return { count: 0 };
          rows.set(data[0].name, data[0].lastRunAt);
          return { count: 1 };
        },
      },
    } as any;
  }

  it('runs a due job once, also with two API copies', async () => {
    const prisma = table();
    const run = jest.fn().mockResolvedValue(undefined);
    const copies = [new ScheduledTasksService(prisma), new ScheduledTasksService(prisma)];
    copies.forEach((copy) => copy.register('job', { everyMinutes: 5 }, run));
    const at = (minutes: number) => Promise.all(copies.map((copy) => copy.runDue(new Date(now.getTime() + minutes * 60_000))));

    await at(0);
    expect(run).toHaveBeenCalledTimes(1);
    await at(4);
    expect(run).toHaveBeenCalledTimes(1);
    await at(5);
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('tries a failed job again at the next check', async () => {
    const service = new ScheduledTasksService(table());
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const run = jest.fn().mockRejectedValueOnce(new Error('no')).mockResolvedValue(undefined);
    service.register('daily', { dailyAtUtc: '02:00' }, run);

    for (const minute of [0, 1, 2]) await service.runDue(new Date(now.getTime() + minute * 60_000));
    expect(run).toHaveBeenCalledTimes(2);
  });

  it('runs one job at a time and keeps Vercel awake meanwhile', async () => {
    const waitUntil = jest.fn();
    (globalThis as any)[Symbol.for('@vercel/request-context')] = { get: () => ({ waitUntil }) };
    const service = new ScheduledTasksService(table());
    let active = 0;
    const run = jest.fn(async () => {
      expect(++active).toBe(1);
      await new Promise((resolve) => setTimeout(resolve, 5));
      active--;
    });
    service.register('a', { everyMinutes: 5 }, run);
    service.register('b', { everyMinutes: 5 }, run);

    service.onRequest();
    service.onRequest();
    await waitUntil.mock.calls[0][0];
    service.onRequest();

    expect(run).toHaveBeenCalledTimes(2);
    expect(waitUntil).toHaveBeenCalledTimes(2);
    delete (globalThis as any)[Symbol.for('@vercel/request-context')];
  });

  it('keeps running other jobs when one fails', async () => {
    const service = new ScheduledTasksService(table());
    jest.spyOn((service as any).logger, 'error').mockImplementation(() => undefined);
    const good = jest.fn().mockResolvedValue(undefined);
    service.register('bad', { everyMinutes: 5 }, async () => Promise.reject(new Error('no')));
    service.register('good', { everyMinutes: 5 }, good);

    await expect(service.runDue(now)).resolves.toBeUndefined();
    expect(good).toHaveBeenCalled();
  });
});
