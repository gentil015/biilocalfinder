import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Help',
  description: 'Ask how BII LocalFinder works, or reach our team by email or phone.',
  path: '/assistant',
});

export default function AssistantLayout({ children }: { children: React.ReactNode }) {
  return children;
}
