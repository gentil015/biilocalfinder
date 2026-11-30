import { normalizeProvider } from '@/src/services/api/normalizers';

describe('normalizeProvider', () => {
  it('uses the nested account avatar when a public profile omits the top-level avatar', () => {
    const provider = normalizeProvider({
      id: 'provider-1',
      businessName: 'Byiringiro Didier',
      avatarUrl: null,
      logoUrl: null,
      user: { avatarUrl: 'https://cdn.example.com/provider-avatar.jpg' },
    });

    expect(provider.avatarUrl).toBe('https://cdn.example.com/provider-avatar.jpg');
  });

  it('prefers an explicit provider avatar and leaves a business logo separate', () => {
    const provider = normalizeProvider({
      id: 'provider-1',
      businessName: 'Byiringiro Didier',
      avatarUrl: 'https://cdn.example.com/search-avatar.jpg',
      logoUrl: 'https://cdn.example.com/business-logo.jpg',
      user: { avatarUrl: 'https://cdn.example.com/account-avatar.jpg' },
    });

    expect(provider.avatarUrl).toBe('https://cdn.example.com/search-avatar.jpg');
    expect(provider.logoUrl).toBe('https://cdn.example.com/business-logo.jpg');
  });
});
