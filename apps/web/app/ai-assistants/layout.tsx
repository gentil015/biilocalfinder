import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Find and book local services in Rwanda with Claude',
  description: 'Connect BII LocalFinder to Claude: find a plumber or cleaner in Rwanda, compare real prices, ask for a price and follow your bookings.',
  path: '/ai-assistants',
});

export default function AiAssistantsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
