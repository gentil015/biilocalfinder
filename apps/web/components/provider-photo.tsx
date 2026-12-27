'use client';

import { useState } from 'react';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';

/** Wider than this, times its height, is a logo with a name beside it. */
const WIDE = 2;

/**
 * The provider's own photo or logo as the main picture. It fills its box, kept
 * near the top so a face stays in view. Only a very wide logo shows whole, on a
 * soft copy of itself, as filling would cut its name. Without a photo, or when
 * it fails to load, the 3D picture of their trade stands in with their initials.
 * Give it a size and corners.
 */
export function ProviderPhoto({ src, name, words, className = '' }: { src?: string | null; name: string; words: (string | null | undefined)[]; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
  const [wide, setWide] = useState<string | null>(null);
  const measure = (image: HTMLImageElement) => {
    if (image.naturalWidth === 0) setFailed(src!);
    else if (image.naturalWidth > image.naturalHeight * WIDE) setWide(src!);
  };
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
        {wide === src && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={src} alt="" aria-hidden="true" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
        )}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          // A picture can load or fail before React is listening.
          ref={(image) => {
            if (image?.complete) measure(image);
          }}
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onLoad={(event) => measure(event.currentTarget)}
          onError={() => setFailed(src)}
          className={`absolute inset-0 h-full w-full ${wide === src ? 'object-contain' : 'object-cover object-[50%_20%]'}`}
        />
      </span>
    </span>
  );
}
