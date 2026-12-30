import * as bcrypt from 'bcrypt';
import { PasswordGuardService } from './password-guard.service';

describe('PasswordGuardService', () => {
  let rows: { id: number; account: string; place: string; createdAt: Date }[];
  let guard: PasswordGuardService;
  let hash: string;
  const fits = (row: any, where: any) =>
    Object.entries(where).every(([key, want]: any) => (want?.gte ? row[key] >= want.gte : want?.lt ? row[key] < want.lt : row[key] === want));

  beforeAll(async () => { hash = await bcrypt.hash('right', 4); });
  beforeEach(() => {
    rows = [];
    let id = 0;
    guard = new PasswordGuardService({
      passwordFailure: {
        create: jest.fn(async ({ data }) => (rows.push({ id: ++id, createdAt: new Date(), ...data }), { id })),
        count: jest.fn(async ({ where }) => rows.filter((row) => fits(row, where)).length),
        deleteMany: jest.fn(async ({ where }) => { rows = rows.filter((row) => !fits(row, where)); }),
      },
    } as any);
  });
  const attempt = (password: string, place = 'home', account = 'u1', limit?: () => Promise<unknown>) =>
    guard.matches({ account, place, password, hash }, limit);

  it('stops the sixth guess, even the right one, and tells the owner once', async () => {
    const warn = jest.fn().mockResolvedValue(undefined);
    for (let i = 0; i < 5; i++) await expect(attempt('wrong', 'home', 'u1', warn)).resolves.toBe(false);
    await expect(attempt('right', 'home', 'u1', warn)).rejects.toMatchObject({ status: 429 });
    expect(warn).toHaveBeenCalledTimes(1);
  });

  it('does not lock out the owner in another place, or another account', async () => {
    for (let i = 0; i < 6; i++) await attempt('wrong').catch(() => undefined);
    await expect(attempt('right', 'phone')).resolves.toBe(true);
    await expect(attempt('right', 'home', 'u2')).resolves.toBe(true);
  });

  it('stops guesses that come from many places', async () => {
    for (let i = 0; i < 30; i++) await attempt('wrong', `place-${i}`);
    await expect(attempt('right', 'place-31')).rejects.toMatchObject({ status: 429 });
  });

  it('opens again after 15 minutes, although someone kept trying', async () => {
    for (let i = 0; i < 9; i++) await attempt('wrong').catch(() => undefined);
    rows.forEach((row) => { row.createdAt = new Date(Date.now() - 16 * 60_000); });
    await expect(attempt('right')).resolves.toBe(true);
  });

  it('forgets the mistakes after the right password or a new one', async () => {
    for (let i = 0; i < 4; i++) await attempt('wrong');
    await attempt('right');
    expect(rows).toHaveLength(0);
    for (let i = 0; i < 5; i++) await attempt('wrong');
    await guard.forget('u1');
    await expect(attempt('right')).resolves.toBe(true);
  });

  it('lets no more than 5 through when many arrive together', async () => {
    const results = await Promise.allSettled(Array.from({ length: 40 }, () => attempt('wrong')));
    expect(results.filter((r) => r.status === 'fulfilled').length).toBeLessThanOrEqual(5);
  });

  it('keeps no readable address', async () => {
    await attempt('wrong', '41.186.0.1');
    expect(JSON.stringify(rows)).not.toMatch(/41\.186|"u1"/);
  });
});
