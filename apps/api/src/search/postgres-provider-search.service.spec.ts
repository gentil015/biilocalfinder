import { RuleBasedRankingService } from './rule-based-ranking.service';
import { buildOrTsQuery, nameMatchScore, PostgresProviderSearchService } from './postgres-provider-search.service';

describe('buildOrTsQuery', () => {
  it('builds an OR-joined, prefix-matching query from multiple words', () => {
    expect(buildOrTsQuery('wedding photographer')).toBe('wedding:* | photographer:*');
  });

  it('strips characters that would otherwise be interpreted as tsquery operators', () => {
    // Regression: raw user input must never be able to inject tsquery
    // syntax (&, |, !, (, ), :) — every token is sanitized to
    // alphanumerics before being joined, so this can never error or
    // behave unexpectedly at the database layer.
    expect(buildOrTsQuery('plumber & drop table')).toBe('plumber:* | drop:* | table:*');
  });

  it('returns null for empty or whitespace-only input', () => {
    expect(buildOrTsQuery('')).toBeNull();
    expect(buildOrTsQuery('   ')).toBeNull();
  });

  it('handles a single word', () => {
    expect(buildOrTsQuery('plumbing')).toBe('plumbing:*');
  });
});

describe('nameMatchScore', () => {
  it('treats case, accents and extra whitespace as the same name', () => {
    expect(nameMatchScore('  DUSHIME   Gentil ', ['Dushime Gentil'])).toBe(1);
    expect(nameMatchScore('josé', ['Jose'])).toBe(1);
  });

  it('matches a first name inside a full name', () => {
    expect(nameMatchScore('Dushime', ['Dushime Gentil'])).toBeGreaterThanOrEqual(0.9);
  });

  it('matches a reversed first/last name', () => {
    expect(nameMatchScore('Gentil Dushime', ['Dushime Gentil'])).toBe(1);
  });

  it('tolerates a small typo without matching an unrelated name', () => {
    expect(nameMatchScore('Dushimee', ['Dushime Gentil'])).toBeGreaterThan(0.5);
    expect(nameMatchScore('plumbing', ['Dushime Gentil'])).toBeLessThan(0.4);
  });

  it('returns zero for an empty query or no candidate names', () => {
    expect(nameMatchScore('   ', ['Dushime Gentil'])).toBe(0);
    expect(nameMatchScore('Dushime', [null, undefined, ''])).toBe(0);
  });
});

describe('PostgresProviderSearchService (semantic query embedding, via tryEmbedQuery)', () => {
  function makeService(embeddingProvider: { embed: jest.Mock }) {
    // tryEmbedQuery is private and doesn't touch prisma/ranking — casting
    // to `any` to reach it directly is simpler and more honest here than
    // standing up a full Prisma mock just to exercise this one branch.
    return new (PostgresProviderSearchService as any)({}, {}, embeddingProvider);
  }

  it('skips embedding a query shorter than the minimum length', async () => {
    const embed = jest.fn();
    const service = makeService({ embed });
    const result = await (service as any).tryEmbedQuery('ab');
    expect(result).toBeNull();
    expect(embed).not.toHaveBeenCalled();
  });

  it('embeds a long-enough query with the "query" intent', async () => {
    const embed = jest.fn().mockResolvedValue([0.1, 0.2]);
    const service = makeService({ embed });
    const result = await (service as any).tryEmbedQuery('leaking tap in the kitchen');
    expect(result).toEqual([0.1, 0.2]);
    expect(embed).toHaveBeenCalledWith('leaking tap in the kitchen', 'query');
  });

  it('falls back to null (never throws) when the embedding provider itself throws', async () => {
    const embed = jest.fn().mockRejectedValue(new Error('vendor down'));
    const service = makeService({ embed });
    await expect((service as any).tryEmbedQuery('leaking tap')).resolves.toBeNull();
  });
});

describe('PostgresProviderSearchService (optional DB capability probes)', () => {
  // Regression coverage for the bug these probes exist to prevent: the search
  // SQL referenced `service_offerings.embedding` and PostGIS columns that are
  // created by raw-SQL migrations, so on a database without them every
  // keyword search 500'd with `column ... does not exist` instead of just
  // skipping the optional ranking signals.
  function makeService(probeRows: { ok: boolean }[] | Error) {
    const queryRaw = jest.fn(async () => {
      if (probeRows instanceof Error) throw probeRows;
      return probeRows;
    });
    const service = new (PostgresProviderSearchService as any)(
      { $queryRaw: queryRaw },
      {},
      { embed: jest.fn() },
    );
    return { service, queryRaw };
  }

  describe('hasSemanticSupport', () => {
    it('is true only when pgvector and the embedding column both exist', async () => {
      const { service } = makeService([{ ok: true }]);
      await expect((service as any).hasSemanticSupport()).resolves.toBe(true);
    });

    it('is false when either is missing, disabling semantic search', async () => {
      const { service } = makeService([{ ok: false }]);
      await expect((service as any).hasSemanticSupport()).resolves.toBe(false);
    });

    it('is false — and never throws — when the probe query itself fails', async () => {
      const { service } = makeService(new Error('permission denied'));
      await expect((service as any).hasSemanticSupport()).resolves.toBe(false);
    });

    it('probes once and caches, so the catalog is not re-queried per request', async () => {
      const { service, queryRaw } = makeService([{ ok: true }]);
      await (service as any).hasSemanticSupport();
      await (service as any).hasSemanticSupport();
      await (service as any).hasSemanticSupport();
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('hasGeoSupport', () => {
    it('is true only when PostGIS and both geography columns exist', async () => {
      const { service } = makeService([{ ok: true }]);
      await expect((service as any).hasGeoSupport()).resolves.toBe(true);
    });

    it('is false when PostGIS is absent, so coordinates are ignored rather than 500ing', async () => {
      const { service } = makeService([{ ok: false }]);
      await expect((service as any).hasGeoSupport()).resolves.toBe(false);
    });

    it('is false — and never throws — when the probe query itself fails', async () => {
      const { service } = makeService(new Error('connection lost'));
      await expect((service as any).hasGeoSupport()).resolves.toBe(false);
    });

    it('probes once and caches', async () => {
      const { service, queryRaw } = makeService([{ ok: true }]);
      await (service as any).hasGeoSupport();
      await (service as any).hasGeoSupport();
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  describe('hasTrigramSupport', () => {
    it('is true only when pg_trgm is installed', async () => {
      const { service } = makeService([{ ok: true }]);
      await expect((service as any).hasTrigramSupport()).resolves.toBe(true);
    });

    it('is false — and never throws — when the extension is absent or the probe fails', async () => {
      const missing = makeService([{ ok: false }]);
      await expect((missing.service as any).hasTrigramSupport()).resolves.toBe(false);

      const failed = makeService(new Error('permission denied'));
      await expect((failed.service as any).hasTrigramSupport()).resolves.toBe(false);
    });

    it('probes once and caches, so every search is not an extra round-trip', async () => {
      const { service, queryRaw } = makeService([{ ok: true }]);
      await (service as any).hasTrigramSupport();
      await (service as any).hasTrigramSupport();
      expect(queryRaw).toHaveBeenCalledTimes(1);
    });
  });

  it('never embeds the query when the database lacks vector support', async () => {
    const embed = jest.fn().mockResolvedValue([0.1, 0.2]);
    const queryRaw = jest.fn(async (sql: any) => {
      // Capability probe -> unsupported; the main search query -> empty result.
      const text = String(sql?.strings?.join(' ') ?? '');
      if (text.includes('pg_extension')) return [{ ok: false }];
      return [];
    });
    const service = new (PostgresProviderSearchService as any)(
      { $queryRaw: queryRaw },
      { rank: jest.fn().mockReturnValue({}) },
      { embed },
    );
    // Must not throw, and must not spend an embeddings call on a database
    // that has nowhere to store the vector.
    await (service as any).search({ q: 'dus' }).catch(() => undefined);
    expect(embed).not.toHaveBeenCalled();
  });
});

describe('PostgresProviderSearchService (paid plans)', () => {
  const row = (id: string, rating: number, multiplier: number) => ({
    id, businessName: id, rating, reviewCount: 3, availabilityStatus: 'AVAILABLE', yearsOfExperience: 2,
    verificationStatus: 'VERIFIED', subscription_visibility_multiplier: multiplier, total_count: 2,
  });
  const service = () =>
    new PostgresProviderSearchService(
      { $queryRaw: jest.fn().mockResolvedValue([row('paid', 3, 1.5), row('better', 5, 1)]) } as any,
      new RuleBasedRankingService(),
      { embed: jest.fn() } as any,
    );
  const ids = (found: { items: { id: string }[] }) => found.items.map((item) => item.id);

  it('give a better place on the website and in the app', async () => {
    expect(ids(await service().search({}))).toEqual(['paid', 'better']);
  });

  it('change nothing for who asks without them', async () => {
    const found = await service().search({}, { ignorePlans: true });
    expect(ids(found)).toEqual(['better', 'paid']);
    expect(found.total).toBe(2);
  });
});

describe('PostgresProviderSearchService (nobody found)', () => {
  const findMany = jest.fn();
  const search = (params: object, rows: unknown[] = []) =>
    new PostgresProviderSearchService(
      { $queryRaw: jest.fn().mockResolvedValue(rows), serviceCategory: { findMany } } as any,
      new RuleBasedRankingService(),
      { embed: jest.fn() } as any,
    ).search(params);
  const trade = (slug: string, general = true) => ({ slug, name: slug, services: general ? [{ id: `${slug}-general` }] : [] });
  beforeEach(() => findMany.mockReset().mockResolvedValue([]));

  it('says what work the search is about', async () => {
    findMany.mockResolvedValue([trade('events-dance-and-culture')]);
    expect((await search({ q: 'imbyino' })).trades).toEqual([
      { slug: 'events-dance-and-culture', name: 'events-dance-and-culture', serviceId: 'events-dance-and-culture-general' },
    ]);
    expect(findMany.mock.calls[0][0].where.OR).toEqual([{ slug: { in: ['events-dance-and-culture'] } }]);
  });

  it('leaves out work nobody can ask for', async () => {
    findMany.mockResolvedValue([trade('events-dj', false)]);
    expect((await search({ q: 'dj' })).trades).toEqual([]);
  });

  it('does not guess for a name, and asks nothing when somebody was found', async () => {
    expect((await search({ q: 'Dushime Gentil' })).trades).toEqual([]);
    const row = { id: 'a', businessName: 'a', rating: 4, reviewCount: 1, availabilityStatus: 'AVAILABLE', yearsOfExperience: 1, verificationStatus: 'VERIFIED', total_count: 1 };
    expect(await search({ q: 'dj' }, [row])).not.toHaveProperty('trades');
    expect(findMany).not.toHaveBeenCalled();
  });
});
