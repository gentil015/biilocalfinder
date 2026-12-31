import { BookingReminderProcessor } from './booking-reminder.processor';

describe('booking reminders', () => {
  afterEach(() => jest.useRealTimers());

  /** One confirmed booking, kept as the database would keep it. */
  function build(scheduledAt: string) {
    const booking: Record<string, any> = {
      id: 'b1', status: 'CONFIRMED', scheduledAt: new Date(scheduledAt),
      reminder24hSentAt: null, reminder2hSentAt: null, reminder30mSentAt: null,
      client: { userId: 'client' }, provider: { userId: 'provider', businessName: 'Mugisha Plumbing' },
      serviceRequest: { title: 'Leak', service: { name: 'Plumbing' } },
    };
    const open = (where: any) => Object.keys(where).filter((key) => key.startsWith('reminder')).every((key) => booking[key] === null);
    const prisma: any = {
      booking: {
        findMany: jest.fn(({ where }) => Promise.resolve(open(where) && booking.scheduledAt > where.scheduledAt.gt && booking.scheduledAt <= where.scheduledAt.lte ? [booking] : [])),
        updateMany: jest.fn(({ where, data }) => {
          if (!open(where)) return Promise.resolve({ count: 0 });
          Object.assign(booking, data);
          return Promise.resolve({ count: 1 });
        }),
      },
    };
    const notify = jest.fn().mockResolvedValue(undefined);
    const processor = new BookingReminderProcessor(prisma, { notify } as any, { register: jest.fn() } as any);
    /** Runs every 5 minutes between two times, and gives the times at which something was sent. */
    const sweep = async (from: string, to: string) => {
      const sent: string[] = [];
      jest.useFakeTimers();
      for (let at = Date.parse(from); at <= Date.parse(to); at += 5 * 60_000) {
        jest.setSystemTime(at);
        const before = notify.mock.calls.length;
        await processor.run();
        if (notify.mock.calls.length > before) sent.push(new Date(at).toISOString().slice(0, 16));
      }
      return sent;
    };
    return { sweep, notify };
  }

  it('reminds once, in the morning of the day before, when only a day was agreed', async () => {
    const { sweep, notify } = build('2027-01-10T00:00:00Z');
    // 06:00 UTC is 08:00 in Kigali. Nothing comes at night.
    expect(await sweep('2027-01-08T20:00:00Z', '2027-01-10T01:00:00Z')).toEqual(['2027-01-09T06:00']);
    expect(notify.mock.calls.map(([sent]) => sent.userId)).toEqual(['client', 'provider']);
    expect(notify.mock.calls[0][0].body).toMatch(/is tomorrow/);
    expect(notify.mock.calls[0][0].body).not.toMatch(/\d:\d\d/);
  });

  it('says nothing at night about a day that was agreed late in the evening', async () => {
    const { sweep } = build('2027-01-10T00:00:00Z');
    expect(await sweep('2027-01-09T19:00:00Z', '2027-01-10T01:00:00Z')).toEqual([]);
  });

  it('keeps the three reminders when an hour is known', async () => {
    const { sweep } = build('2027-01-10T08:00:00Z');
    expect(await sweep('2027-01-09T06:00:00Z', '2027-01-10T09:00:00Z')).toEqual(['2027-01-09T08:00', '2027-01-10T06:00', '2027-01-10T07:30']);
  });
});
