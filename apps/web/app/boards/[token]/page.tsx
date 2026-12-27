import type { Metadata } from 'next';
import { cache } from 'react';
import { notFound } from 'next/navigation';
import type { Idea } from '@/components/idea-photos';
import { SharedAlbum } from '@/components/shared-album';
import { API_URL } from '@/lib/api';
import { SHARE_IMAGE, absoluteImageUrl } from '@/lib/seo';

export const dynamic = 'force-dynamic';

/** Never kept in a cache: when the owner stops sharing, the link must stop at once. */
const getAlbum = cache(async (token: string): Promise<{ name: string; items: Idea[] } | null> => {
  const response = await fetch(`${API_URL}/api/boards/shared/${encodeURIComponent(token)}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) });
  if (response.ok) return response.json();
  if (response.status < 500) return null;
  throw new Error(`Album: ${response.status}`);
});

type Props = { params: Promise<{ token: string }> };

/** WhatsApp shows this name and photo under the link. Search engines must not list it. */
export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const robots = { index: false, follow: false };
  const album = await getAlbum((await params).token).catch(() => null);
  if (!album) return { title: 'Album', robots };
  const cover = absoluteImageUrl(album.items[0]?.url);
  const description = 'Photos of work by people on BII LocalFinder.';
  return {
    title: album.name,
    description,
    robots,
    openGraph: { title: album.name, description, images: [cover ? { url: cover } : SHARE_IMAGE] },
  };
}

export default async function SharedAlbumPage({ params }: Props) {
  const album = await getAlbum((await params).token);
  if (!album) notFound();
  return <SharedAlbum name={album.name} items={album.items} />;
}
