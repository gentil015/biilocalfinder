import {
  buildCategoryIndex,
  rankServiceCandidates,
  tokenize,
} from './service-retrieval';

function service(key: string, name: string, category: string) {
  return { key, name, category };
}

function bigCatalog() {
  // A few relevant services plus many unrelated ones, so the retrieval limit
  // actually has to choose rather than pass everything through.
  const relevant = [
    service('home-services-plumbing/leak-detection', 'Leak detection and pipe repair', 'Plumbing'),
    service('home-services-plumbing/toilet-repair', 'Toilet repair and installation', 'Plumbing'),
    service('home-services-electrical/wiring', 'House wiring and sockets', 'Electrical'),
    service('technology-cctv-installation/camera-install', 'CCTV camera installation', 'CCTV installation'),
  ];
  const filler = Array.from({ length: 120 }, (_, i) =>
    service(`misc-category-${i}/service-${i}`, `Unrelated service ${i}`, `Misc category ${i}`),
  );
  return [...relevant, ...filler];
}

describe('service-retrieval', () => {
  it('passes a small catalog through unchanged', () => {
    const catalog = [
      service('plumbing/leak', 'Leak repair', 'Plumbing'),
      service('cleaning/deep', 'Deep cleaning', 'Cleaning'),
    ];
    expect(rankServiceCandidates(catalog, 'anything at all')).toEqual(catalog);
  });

  it('keeps matching services and drops unrelated ones for a large catalog', () => {
    const result = rankServiceCandidates(bigCatalog(), 'I need a plumber to fix a leaking pipe');
    const keys = result.map((s) => s.key);
    expect(keys).toContain('home-services-plumbing/leak-detection');
    expect(keys).toContain('home-services-plumbing/toilet-repair');
    expect(keys).not.toContain('misc-category-5/service-5');
    expect(result.length).toBeLessThanOrEqual(60);
  });

  it.each(["ndashaka umufundi w'amazi kunyereza umuyoboro", 'ndashaka umuplombiye'])('understands a Kinyarwanda plumbing phrase through concept expansion: %s', (phrase) => {
    const result = rankServiceCandidates(bigCatalog(), phrase);
    const keys = result.map((s) => s.key);
    expect(keys.some((key) => key.startsWith('home-services-plumbing/'))).toBe(true);
  });

  it('matches a service by its category name', () => {
    const result = rankServiceCandidates(bigCatalog(), 'I need cctv installed');
    expect(result.map((s) => s.key)).toContain('technology-cctv-installation/camera-install');
  });

  it('returns no candidates when the message has no usable service terms', () => {
    expect(rankServiceCandidates(bigCatalog(), 'hi there, how are you?')).toEqual([]);
  });

  it('returns no candidates for a large catalog when every token is a stopword', () => {
    expect(rankServiceCandidates(bigCatalog(), 'please help me with this')).toEqual([]);
  });

  it('keeps the category index unique and sorted', () => {
    const index = buildCategoryIndex([
      service('b/two', 'Two', 'Beta'),
      service('a/one', 'One', 'Alpha'),
      service('a/three', 'Three', 'Alpha'),
    ]);
    expect(index).toEqual([
      { key: 'a', name: 'Alpha' },
      { key: 'b', name: 'Beta' },
    ]);
  });

  it('normalises accents, case and punctuation when tokenizing', () => {
    expect(tokenize('  Électricité, PLOMBERIE!  ')).toEqual(['electricite', 'plomberie']);
  });
});
