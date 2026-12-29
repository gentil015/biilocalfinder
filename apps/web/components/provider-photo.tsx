'use client';

import { useState } from 'react';
import { Photo } from '@/components/photo';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';

/** Wider than this, times its height, is a logo with a name beside it. */
const WIDE = 2;

/**
 * The provider's own photo or logo as the main picture. It fills its box, kept
 * near the top so a face stays in view. Only a very wide logo shows whole, on a
 * soft copy of itself, as filling would cut its name. Without a photo, or when
 * it fails to load, the 3D picture of their trade stands in with their initials.
 * Give it a size and corners; `first` when it is the main picture of
 * the page, `eager` when it is one of a few on screen at the start.
 */
export function ProviderPhoto({ src, name, words, first = false, eager = false, className = '' }: { src?: string | null; name: string; words: (string | null | undefined)[]; first?: boolean; eager?: boolean; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [wide, setWide] = useState<string | null>(null);
  if (!src || failed === src) {
    return (
      <span className={`block ${className}`}>
        <span className="relative block h-full w-full">
          <TradePicture words={words} className="absolute inset-0" />
          <Avatar name={name} className="absolute bottom-2 left-2 h-10 w-10 text-sm ring-2 ring-surface" />
        </span>
      </span>
    );
  }
  return (
    <span className={`block overflow-hidden bg-ink-100 ${className}`}>
      <span className="relative block h-full w-full overflow-hidden">
        {wide === src && <Photo src={src} width={160} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />}
        <Photo
          src={src}
          width={first ? 800 : 480}
          first={first || eager}
          alt={name}
          onSize={(image) => {
            if (image.naturalWidth > image.naturalHeight * WIDE) setWide(src);
          }}
          onFail={() => setFailed(src)}
          className={`absolute inset-0 h-full w-full ${wide === src ? 'object-contain' : 'object-cover object-[50%_20%]'}`}
        />
      </span>
    </span>
  );
}
