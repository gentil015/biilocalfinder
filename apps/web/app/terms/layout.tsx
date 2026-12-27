import { pageMetadata } from '@/lib/seo';

export const metadata = pageMetadata({
  title: 'Terms and Conditions',
  description:
    'Terms for using BII LocalFinder to find local services and work with independent providers.',
  path: '/terms',
});

export default function TermsLayout({ children }: { children: React.ReactNode }) {
  return children;
}
