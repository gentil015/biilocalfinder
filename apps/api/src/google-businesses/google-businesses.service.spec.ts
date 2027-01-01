import { Logger } from '@nestjs/common';
const exec = jest.fn();
jest.mock('ioredis', () => {
  const redis = { on: () => redis, disconnect: jest.fn(), multi: () => ({ incr: () => ({ expire: () => ({ exec }) }) }) };
  return { __esModule: true, default: jest.fn(() => redis) };
});
import { jobsIn } from '../search/job-words';
import { GoogleBusinessesDto } from './google-businesses.dto';
import { GoogleBusinessesService } from './google-businesses.service';
import { GOOGLE_WORDS } from './trades';

const place = (id: string, more = {}) => ({
  id,
  displayName: { text: `Business ${id}` },
  formattedAddress: 'KG 11 Ave, Kigali, Rwanda',
  googleMapsUri: `https://maps.google.com/?cid=${id}`,
  businessStatus: 'OPERATIONAL',
  ...more,
});

describe('GoogleBusinessesService', () => {
  const env = { ...process.env };
  let prisma: any;
  let service: GoogleBusinessesService;
  let fetchMock: jest.SpyInstance;
  const google = (places: unknown[], ok = true) => fetchMock.mockResolvedValue({ ok, status: ok ? 200 : 403, json: async () => ({ places }) });
  const find = async (dto: GoogleBusinessesDto) => (await service.find(dto)).items;
  const sent = () => JSON.parse(fetchMock.mock.calls[0][1].body);

  beforeEach(() => {
    process.env = { ...env, GOOGLE_PLACES_API_KEY: 'secret-key', REDIS_URL: 'redis://test' };
    exec.mockReset().mockResolvedValue([[null, 1], [null, 1]]);
    prisma = {
      provider: { findMany: jest.fn().mockResolvedValue([]) },
      service: { findUnique: jest.fn().mockResolvedValue({ category: { slug: 'home-services-electrical' } }) },
      serviceCategory: { findUnique: jest.fn().mockResolvedValue({ slug: 'home-services-cleaning' }) },
    };
    fetchMock = jest.spyOn(global, 'fetch');
    google([place('1')]);
    service = new GoogleBusinessesService(prisma);
  });
  afterEach(() => {
    process.env = env;
    fetchMock.mockRestore();
  });

  it('asks nobody without a key', async () => {
    delete process.env.GOOGLE_PLACES_API_KEY;
    expect(await find({ q: 'plumber' })).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(exec).not.toHaveBeenCalled();
  });

  it('sends the kind of work and never the words of the visitor', async () => {
    await find({ q: 'umuplombiye, call Jane on 0788123456' });
    expect(sent().textQuery).toBe('plumber');
    expect(JSON.stringify(fetchMock.mock.calls[0])).not.toMatch(/Jane|0788|umuplombiye/);
  });

  it('asks Google nothing for words that name no work', async () => {
    expect(await find({ q: 'Keza Uwase' })).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
    expect(exec).not.toHaveBeenCalled();
  });

  it('reads the work from a chosen service or category', async () => {
    await find({ serviceId: 's' });
    expect(sent().textQuery).toBe('electrician');
    fetchMock.mockClear();
    await find({ categoryId: 'c' });
    expect(sent().textQuery).toBe('cleaning service');
  });

  it('sends a rounded place, and stays in Rwanda', async () => {
    await find({ q: 'plumber', lat: -1.503219, lng: 29.634987 });
    const { low, high } = sent().locationRestriction.rectangle;
    expect((low.latitude + high.latitude) / 2).toBeCloseTo(-1.5, 6);
    expect((low.longitude + high.longitude) / 2).toBeCloseTo(29.63, 6);
    fetchMock.mockClear();
    expect(await find({ q: 'plumber', lat: -1.29, lng: 36.82 })).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('asks only for fields in the price we planned for', async () => {
    await find({ q: 'plumber' });
    expect(fetchMock.mock.calls[0][1].headers['X-Goog-FieldMask']).toBe('places.id,places.displayName,places.formattedAddress,places.googleMapsUri,places.businessStatus');
  });

  it('leaves out closed ones, other countries, and people who are already here', async () => {
    google([place('1'), place('2', { businessStatus: 'CLOSED_PERMANENTLY' }), place('3', { formattedAddress: 'Goma, DR Congo' }), place('4'), place('5', { googleMapsUri: 'javascript:alert(1)' })]);
    prisma.provider.findMany.mockResolvedValue([{ businessName: 'BUSINESS 4' }]);
    expect((await find({ q: 'plumber' })).map(({ id }) => id)).toEqual(['1']);
  });

  it('always gives the free link, with our words and the nearest town', async () => {
    delete process.env.GOOGLE_PLACES_API_KEY;
    const query = async (dto: GoogleBusinessesDto) => {
      const { mapsUrl } = await service.find(dto);
      return mapsUrl && new URL(mapsUrl).searchParams.get('query');
    };
    expect((await service.find({ q: 'plumber' })).mapsUrl).toMatch(/^https:\/\/www\.google\.com\/maps\/search\/\?api=1&query=plumber/);
    expect(await query({ q: 'umuplombiye, call Jane on 0788123456' })).toBe('plumber near Kigali, Rwanda');
    expect(await query({ serviceId: 's', lat: -1.5032, lng: 29.635 })).toBe('electrician near Musanze, Rwanda');
    expect(await query({ q: 'plumber', lat: -1.938, lng: 30.124 })).toBe('plumber near Kigali, Rwanda');
    expect(await query({ q: 'Keza Uwase' })).toBeNull();
    expect(await query({ q: 'plumber', lat: -1.29, lng: 36.82 })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('stops at the daily limit, and when nobody can count', async () => {
    exec.mockResolvedValue([[null, 151], [null, 1]]);
    expect(await find({ q: 'plumber' })).toEqual([]);
    exec.mockRejectedValue(new Error('down'));
    expect(await find({ q: 'plumber' })).toEqual([]);
    delete process.env.REDIS_URL;
    expect(await find({ q: 'plumber' })).toEqual([]);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('finds nothing when Google refuses or does not answer', async () => {
    google([], false);
    expect(await find({ q: 'plumber' })).toEqual([]);
    fetchMock.mockRejectedValue(new Error('timeout'));
    expect(await find({ q: 'plumber' })).toEqual([]);
  });

  it('writes down why Google refuses, and never the key', async () => {
    const warn = jest.spyOn(Logger.prototype, 'warn').mockImplementation(() => undefined);
    const details = [{ reason: 'BILLING_DISABLED', metadata: { consumer: 'projects/1' } }, { reason: 'key secret-key' }];
    fetchMock.mockResolvedValue({ ok: false, status: 403, json: async () => ({ error: { status: 'PERMISSION_DENIED', message: 'secret-key', details } }) });
    await find({ q: 'plumber' });
    expect(warn.mock.calls).toEqual([['Google Places answered 403 PERMISSION_DENIED BILLING_DISABLED']]);
    warn.mockRestore();
  });

  it.each(['cleaner', 'plumber', 'electrician', 'painter', 'wedding planner', 'decoration', 'catering', 'dj', 'mc', 'photographer', 'music studio', 'film', 'video editing', 'app developer', 'web design', 'logo', 'marketing', 'laptop repair', 'cctv', 'business plan', 'accountant'])(
    'knows what to ask for "%s"',
    (words) => expect(GOOGLE_WORDS[jobsIn(words)!.categories[0]]).toBeTruthy(),
  );
});
