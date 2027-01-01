import { INestApplication } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { AddressInfo } from 'net';
import { AvailabilityService } from '../../availability/availability.service';
import { JwtAuthGuard } from '../../auth/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../../auth/guards/optional-jwt-auth.guard';
import { PROVIDER_SEARCH_SERVICE } from '../../search/provider-search.interface';
import { SearchController } from '../../search/search.controller';
import { ServiceOfferingsController } from '../../service-offerings/service-offerings.controller';
import { ServiceOfferingsService } from '../../service-offerings/service-offerings.service';

describe('what the CDN may keep', () => {
  const search = { search: jest.fn() };
  const offerings = { listPublic: jest.fn(), findPublic: jest.fn(), listMine: jest.fn() };
  let app: INestApplication;
  let url: string;
  const header = async (path: string) => {
    const response = await fetch(url + path);
    return [response.status, response.headers.get('cache-control')];
  };
  const KEPT = [200, 'public, max-age=0, s-maxage=60, stale-while-revalidate=60'];

  beforeAll(async () => {
    const allow = { canActivate: () => true };
    const module = await Test.createTestingModule({
      controllers: [SearchController, ServiceOfferingsController],
      providers: [
        { provide: PROVIDER_SEARCH_SERVICE, useValue: search },
        { provide: AvailabilityService, useValue: { summariesForProviders: async () => new Map() } },
        { provide: ServiceOfferingsService, useValue: offerings },
      ],
    })
      .overrideGuard(JwtAuthGuard).useValue(allow)
      .overrideGuard(OptionalJwtAuthGuard).useValue(allow)
      .compile();
    app = module.createNestApplication({ logger: false });
    await app.listen(0);
    url = `http://127.0.0.1:${(app.getHttpServer().address() as AddressInfo).port}`;
  });
  beforeEach(() => {
    search.search.mockResolvedValue({ items: [], total: 0 });
    offerings.listPublic.mockResolvedValue([]);
    offerings.findPublic.mockResolvedValue({ id: 'a' });
  });
  afterAll(() => app.close());

  it('keeps the lists that are the same for everyone', async () => {
    expect(await header('/search/providers?limit=8')).toEqual(KEPT);
    expect(await header('/service-offerings')).toEqual(KEPT);
    expect(await header('/catalog/offerings')).toEqual(KEPT);
  });

  it('does not keep where somebody is', async () => {
    expect(await header('/search/providers?lat=-1.95&lng=30.06')).toEqual([200, null]);
  });

  it('does not keep an error', async () => {
    search.search.mockRejectedValue(new Error('down'));
    offerings.listPublic.mockRejectedValue(new Error('down'));
    expect(await header('/search/providers')).toEqual([500, null]);
    expect(await header('/service-offerings')).toEqual([500, null]);
  });

  it('does not keep a page that knows its visitor', async () => {
    expect(await header('/service-offerings/a')).toEqual([200, null]);
  });
});
