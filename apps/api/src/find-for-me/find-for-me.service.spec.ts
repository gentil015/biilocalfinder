import { FindForMeService } from './find-for-me.service';
import { FindForMeDto } from './dto/find-for-me.dto';
import { ParsedSearch, SearchFilters } from '../search-assist/search-assist.service';
import { ProviderSearchResultItem } from '../search/provider-search.interface';

function provider(id: string, overrides: Partial<ProviderSearchResultItem> = {}): ProviderSearchResultItem {
  return {
    id,
    businessName: `Provider ${id}`,
    avatarUrl: null,
    rating: 4.5,
    reviewCount: 12,
    verifiedReviewCount: 4,
    verificationStatus: 'VERIFIED',
    businessVerified: true,
    adminVerified: false,
    availabilityStatus: 'AVAILABLE',
    yearsOfExperience: 5,
    distanceKm: 2.3,
    servesArea: true,
    startingPrice: 20_000,
    currency: 'RWF',
    latitude: -1.94,
    longitude: 30.06,
    score: 0.9,
    matchReasons: ['Relevant service', 'Good rating'],
    ...overrides,
  };
}

function parsed(overrides: Partial<ParsedSearch> = {}): ParsedSearch {
  return {
    reply: 'Looking for a plumber in Kigali.',
    language: 'en',
    filters: { serviceId: 'svc-plumbing', sort: 'recommended' },
    chips: [
      { key: 'service', value: 'Plumbing' },
      { key: 'location', value: 'Kigali' },
    ],
    suggestedCount: 1,
    skippedCount: 0,
    ...overrides,
  };
}

function setup(parseResult: ParsedSearch, search: jest.Mock) {
  const searchAssist = { parse: jest.fn().mockResolvedValue(parseResult) };
  const providerSearch = { search };
  const availability = {
    summariesForProviders: jest.fn().mockImplementation(async (ids: string[]) =>
      new Map(
        ids.map((id) => [
          id,
          {
            paused: false,
            availableToday: true,
            availableTomorrow: true,
            nextAvailableDate: null,
            nextAvailableLabel: 'Available today',
          },
        ]),
      ),
    ),
  };
  const service = new FindForMeService(searchAssist as any, availability as any, providerSearch as any);
  return { service, searchAssist, providerSearch, availability };
}

const DTO: FindForMeDto = {
  consentToProcess: true,
  message: 'Find a plumber in Kigali',
};

describe('FindForMeService', () => {
  it('returns real ranked providers with availability for an exact match', async () => {
    const search = jest.fn().mockResolvedValue({
      items: [provider('p1'), provider('p2')],
      total: 2,
      page: 1,
      limit: 6,
    });
    const { service, availability } = setup(parsed(), search);

    const result = await service.search(DTO);

    expect(result.exact).toBe(true);
    expect(result.total).toBe(2);
    expect(result.providers).toHaveLength(2);
    expect(result.providers[0].availability?.availableToday).toBe(true);
    expect(result.alternatives).toEqual([]);
    expect(result.suggestions).toEqual([]);
    expect(result.serviceId).toBe('svc-plumbing');
    expect(result.serviceLabel).toBe('Plumbing');
    expect(result.reply).toMatch(/^I found 2 providers for plumbing in Kigali\./);
    expect(availability.summariesForProviders).toHaveBeenCalledWith(['p1', 'p2']);
  });

  it('passes a provider-name query through and returns the matching provider', async () => {
    const search = jest.fn().mockResolvedValue({
      items: [provider('p-name', { businessName: 'Dushime Gentil' })],
      total: 1,
      page: 1,
      limit: 6,
    });
    const { service } = setup(
      parsed({
        filters: { q: 'dushime gentil', sort: 'recommended' },
        chips: [{ key: 'provider', value: 'Dushime Gentil' }],
      }),
      search,
    );

    const result = await service.search({ ...DTO, message: 'Dushime gentil' });

    expect(search).toHaveBeenCalledWith(
      expect.objectContaining({ q: 'dushime gentil', countryCode: 'RW' }),
    );
    expect(result.providers[0].businessName).toBe('Dushime Gentil');
    expect(result.criteria).toContainEqual({ key: 'provider', value: 'Dushime Gentil' });
    expect(result.reply).toMatch(/^I found 1 provider\b/);
  });

  it('sends the exact structured filters, page and limit to the marketplace search', async () => {
    const search = jest.fn().mockResolvedValue({ items: [provider('p1')], total: 1, page: 1, limit: 4 });
    const { service } = setup(
      parsed({ filters: { serviceId: 'svc-plumbing', maxPrice: 50_000, sort: 'recommended' } }),
      search,
    );

    await service.search({ ...DTO, limit: 4, page: 2 });

    expect(search).toHaveBeenCalledWith({
      serviceId: 'svc-plumbing',
      maxPrice: 50_000,
      sort: 'recommended',
      page: 2,
      limit: 4,
      countryCode: 'RW',
    });
  });

  it('falls back to real broader providers and suggestions when nothing matches exactly', async () => {
    const search = jest
      .fn()
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 6 })
      .mockResolvedValueOnce({ items: [provider('alt1')], total: 1, page: 1, limit: 4 });
    const { service } = setup(
      parsed({
        filters: { serviceId: 'svc-plumbing', maxPrice: 10_000, verifiedOnly: true, sort: 'recommended' },
      }),
      search,
    );

    const result = await service.search(DTO);

    expect(result.exact).toBe(false);
    expect(result.total).toBe(0);
    expect(result.providers).toEqual([]);
    expect(result.alternatives).toHaveLength(1);
    expect(result.alternatives[0].id).toBe('alt1');
    // The relaxed query drops the budget and verification constraints.
    const relaxedParams = search.mock.calls[1][0] as SearchFilters;
    expect(relaxedParams.maxPrice).toBeUndefined();
    expect(relaxedParams.verifiedOnly).toBeUndefined();
    expect(result.suggestions.length).toBeGreaterThan(0);
    expect(result.reply).toBeTruthy();
  });

  it('drops the service constraint as a last resort and keeps the location', async () => {
    const search = jest
      .fn()
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 6 })
      .mockResolvedValueOnce({ items: [], total: 0, page: 1, limit: 4 })
      .mockResolvedValueOnce({ items: [provider('broad')], total: 1, page: 1, limit: 4 });
    const { service } = setup(parsed(), search);

    const result = await service.search(DTO);

    const broadParams = search.mock.calls[2][0] as SearchFilters;
    expect(broadParams.serviceId).toBeUndefined();
    expect(result.alternatives[0].id).toBe('broad');
  });

  it('offers same-category providers, never unrelated ones, when the exact service is missing', async () => {
    const search = jest.fn().mockResolvedValue({ items: [], total: 0, page: 1, limit: 4 });
    const { service } = setup(
      parsed({
        filters: { serviceId: 'wedding-photo', categoryId: 'photography', q: 'wedding photographer', sort: 'recommended' },
      }),
      search,
    );

    const result = await service.search(DTO);

    const calls = search.mock.calls.map(([params]) => params);
    expect(calls).toHaveLength(3);
    expect(calls.every((params) => params.categoryId === 'photography' && params.q === undefined)).toBe(true);
    expect(calls[2].serviceId).toBeUndefined();
    expect(result.alternatives).toEqual([]);
  });

  it('combines the original request and the refinement so follow-ups keep context', async () => {
    const search = jest.fn().mockResolvedValue({ items: [provider('p1')], total: 1, page: 1, limit: 6 });
    const { service, searchAssist } = setup(parsed(), search);

    await service.search({
      ...DTO,
      message: 'Only verified ones',
      history: [
        { role: 'user', text: 'Find a plumber in Kigali' },
        { role: 'assistant', text: 'I found 3 plumbers.' },
      ],
    });

    const sent = searchAssist.parse.mock.calls[0][0].message as string;
    expect(sent).toContain('Find a plumber in Kigali');
    expect(sent).toContain('Only verified ones');
  });

  it('localizes the conversational copy in French', async () => {
    const search = jest.fn().mockResolvedValue({ items: [provider('p1')], total: 1, page: 1, limit: 6 });
    const { service } = setup(parsed({ language: 'fr' }), search);

    const result = await service.search({ ...DTO, language: 'fr' });

    expect(result.language).toBe('fr');
    expect(result.reply).toContain('J’ai trouvé');
  });
});
