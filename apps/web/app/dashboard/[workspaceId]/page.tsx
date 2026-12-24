'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { LoadingBlock } from '@/components/ui/page';

/**
 * Opening a workspace makes it the active one (WorkspaceFrame does that in the
 * layout) and lands on the single provider home. Kept because invitation
 * emails, the workspace switcher and old bookmarks link here.
 */
export default function WorkspaceEntryPage() {
  const router = useRouter();
  useEffect(() => router.replace('/provider/dashboard'), [router]);
  return (
    <main className="page-narrow py-6 md:py-10">
      <LoadingBlock label="Loading…" />
    </main>
  );
}
