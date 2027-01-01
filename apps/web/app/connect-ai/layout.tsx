import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Connect an AI assistant', robots: { index: false, follow: false } };

export default function ConnectAiLayout({ children }: { children: React.ReactNode }) {
  return children;
}
