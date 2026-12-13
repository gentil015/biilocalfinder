import { RuleBasedRankingService } from './rule-based-ranking.service';
import { RankableProvider } from './provider-ranking.interface';

function baseProvider(overrides: Partial<RankableProvider> = {}): RankableProvider {
  return {
    id: '1',
    distanceKm: 5,
    rating: 4,
    availabilityStatus: 'AVAILABLE',
    yearsOfExperience: 5,
    verificationStatus: 'VERIFIED',
    ...overrides,
  };
}

describe('RuleBasedRankingService', () => {
  const ranking = new RuleBasedRankingService();

  it('ranks a closer provider above a farther one, all else equal', () => {
    const near = ranking.score(baseProvider({ distanceKm: 1 }));
    const far = ranking.score(baseProvider({ distanceKm: 40 }));
    expect(near).toBeGreaterThan(far);
  });

  it('ranks a higher-rated provider above a lower-rated one', () => {
    const good = ranking.score(baseProvider({ rating: 5 }));
    const bad = ranking.score(baseProvider({ rating: 2 }));
    expect(good).toBeGreaterThan(bad);
  });

  it('rewards verified providers over unverified ones', () => {
    const verified = ranking.score(baseProvider({ verificationStatus: 'VERIFIED' }));
    const unverified = ranking.score(baseProvider({ verificationStatus: 'UNVERIFIED' }));
    expect(verified).toBeGreaterThan(unverified);
  });

  it('treats an unknown distance as neutral rather than penalizing to zero', () => {
    const unknown = ranking.score(baseProvider({ distanceKm: null }));
    const veryFar = ranking.score(baseProvider({ distanceKm: 500 }));
    expect(unknown).toBeGreaterThan(veryFar);
  });

  it('ranks a semantically closer match above an otherwise-identical provider with no match', () => {
    const relevant = ranking.score(baseProvider({ semanticScore: 0.9 }));
    const irrelevant = ranking.score(baseProvider({ semanticScore: 0.1 }));
    const noSignal = ranking.score(baseProvider({ semanticScore: undefined }));
    expect(relevant).toBeGreaterThan(irrelevant);
    // A provider with no semantic signal at all (no query, or nothing
    // indexed) scores the same as before this field existed — it is
    // neither rewarded nor punished for the absence of a match.
    expect(noSignal).toBe(ranking.score(baseProvider()));
  });

  it('ranks a name match above an otherwise-identical provider without one', () => {
    const named = ranking.score(baseProvider({ nameScore: 1 }));
    const noName = ranking.score(baseProvider({ nameScore: undefined }));
    expect(named).toBeGreaterThan(noName);
    // A plain service/keyword search (no name signal) ranks exactly as before.
    expect(noName).toBe(ranking.score(baseProvider()));
  });

  it('applies a configurable subscription visibility multiplier after relevance scoring', () => {
    const free = ranking.score(baseProvider({ subscriptionVisibilityMultiplier: 1 }));
    const standard = ranking.score(baseProvider({ subscriptionVisibilityMultiplier: 1.2 }));
    const pro = ranking.score(baseProvider({ subscriptionVisibilityMultiplier: 1.5 }));
    expect(standard).toBeGreaterThan(free);
    expect(pro).toBeGreaterThan(standard);
  });
});
