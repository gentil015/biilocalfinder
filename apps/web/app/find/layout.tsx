import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Find someone for the job with AI',
  description: 'Say what you need in your own words, in English or Kinyarwanda. Our AI shows providers in Rwanda who can do it, and you can write to them at once.',
  path: '/find',
});

export default function FindLayout({ children }: { children: React.ReactNode }) {
  return children;
}
