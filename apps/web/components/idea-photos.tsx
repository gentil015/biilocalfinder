'use client';

import Link from 'next/link';
import { useI18n } from '@/components/locale-provider';
import { formatBusinessName } from '@/lib/format';

/** A photo of finished work, as the API lists it. */
export interface Idea {
  id: string;
  url: string;
  title: string;
  provider: { id: string; businessName: string };
}

export interface IdeaList {
  items: Idea[];
  total: number;
  categories: { slug: string; name: string }[];
}

/** The photo leads to who did it; the button asks them for the same, with the photo in the request. */
export function IdeaCard({ idea, className = '', imageClassName = '' }: { idea: Idea; className?: string; imageClassName?: string }) {
  const { translateMessage: tr } = useI18n();
  const provider = formatBusinessName(idea.provider.businessName);
  const ask = new URLSearchParams({
    providerId: idea.provider.id,
    description: tr('I want something like this photo: {title}.').replace('{title}', idea.title),
    photoUrl: idea.url,
  });
  return (
    <li className={className}>
      <Link href={`/providers/${idea.provider.id}`} aria-label={`${idea.title}. ${provider}`} className="block overflow-hidden rounded-2xl bg-ink-100">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={idea.url} alt="" loading="lazy" decoding="async" className={`min-h-32 w-full object-cover ${imageClassName}`} />
      </Link>
      <p className="wrap-anywhere mt-2 line-clamp-2 font-semibold text-ink-950">{idea.title}</p>
      <p className="truncate text-md text-ink-600">{provider}</p>
      <Link href={`/requests/new?${ask}`} className="btn-secondary mt-2 w-full">{tr('I want this')}</Link>
    </li>
  );
}

/** Photos in columns, each as tall as it is. */
export function IdeaWall({ ideas }: { ideas: Idea[] }) {
  return (
    <ul className="gap-4 [column-count:2] md:[column-count:3] lg:[column-count:4]">
      {ideas.map((idea) => <IdeaCard key={idea.id} idea={idea} className="mb-6 break-inside-avoid" />)}
    </ul>
  );
}
