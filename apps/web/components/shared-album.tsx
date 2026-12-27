'use client';

import Link from 'next/link';
import { useI18n } from '@/components/locale-provider';
import { formatBusinessName } from '@/lib/format';

export interface SharedPhoto {
  id: string;
  url: string;
  title: string;
  provider: { id: string; businessName: string };
}

/** The album someone sent to family: the photos, who did the work, and a way to ask for a price. */
export function SharedAlbum({ name, items }: { name: string; items: SharedPhoto[] }) {
  const { translateMessage: tr } = useI18n();
  return (
    <main className="page-shell py-6 md:py-10">
      <p className="text-md font-medium text-ink-600">{tr('Album')}</p>
      <h1 className="page-title wrap-anywhere mt-1">{name}</h1>
      <p className="mt-2 max-w-prose text-ink-700">{tr(items.length ? 'Photos of work by people on BII LocalFinder. Tap a photo to see who did it.' : 'This album has no photos right now.')}</p>
      <ul className="mt-6 gap-4 [column-count:2] md:[column-count:3]">
        {items.map((photo) => {
          const provider = formatBusinessName(photo.provider.businessName);
          return (
            <li key={photo.id} className="mb-6 break-inside-avoid">
              <Link href={`/providers/${photo.provider.id}`} aria-label={`${photo.title}. ${provider}`} className="block overflow-hidden rounded-2xl bg-ink-100">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={photo.url} alt="" loading="lazy" decoding="async" className="min-h-32 w-full object-cover" />
              </Link>
              <p className="wrap-anywhere mt-2 font-semibold text-ink-950">{photo.title}</p>
              <p className="wrap-anywhere text-md text-ink-600">{provider}</p>
              <Link href={`/requests/new?providerId=${photo.provider.id}`} className="btn-secondary mt-2 w-full">
                {tr('Ask for a price')}
              </Link>
            </li>
          );
        })}
      </ul>
    </main>
  );
}
