'use client';

import { IdeaWall, type Idea } from '@/components/idea-photos';
import { useI18n } from '@/components/locale-provider';

/** The album someone sent to family: the photos, who did the work, and a way to ask for the same. */
export function SharedAlbum({ name, items }: { name: string; items: Idea[] }) {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="page-shell py-6 md:py-10">
      <p className="text-md font-medium text-ink-600">{tr('Album')}</p>
      <h1 className="page-title wrap-anywhere mt-1">{name}</h1>
      <p className="mb-6 mt-2 max-w-prose text-ink-700">
        {tr(items.length ? 'Photos of work by people on BII LocalFinder. Tap a photo to see who did it.' : 'This album has no photos right now.')}
      </p>
      <IdeaWall ideas={items} />
    </main>
  );
}
