'use client';

import { useState } from 'react';
import { TradePicture } from '@/components/trade-picture';
import { Avatar } from '@/components/ui/avatar';

/**
 * The provider's own photo or logo as the main picture. The whole photo shows,
 * on a soft copy of itself, so no face or logo is cut. Without a photo, or when
 * it fails to load, the 3D picture of their trade stands in with their initials.
 * Give it a size and corners.
 */
export function ProviderPhoto({ src, name, words, className = '' }: { src?: string | null; name: string; words: (string | null | undefined)[]; className?: string }) {
  const [failed, setFailed] = useState<string | null>(null);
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
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={src} alt="" aria-hidden="true" loading="lazy" decoding="async" className="absolute inset-0 h-full w-full scale-125 object-cover opacity-60 blur-xl" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          // A picture can fail before React is listening for onError.
          ref={(image) => {
            if (image?.complete && image.naturalWidth === 0) setFailed(src);
          }}
          src={src}
          alt={name}
          loading="lazy"
          decoding="async"
          onError={() => setFailed(src)}
          className="absolute inset-0 h-full w-full object-contain"
        />
      </span>
    </span>
  );
}
