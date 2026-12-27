'use client';

import { useState } from 'react';
import { formatInitials } from '@/lib/format';
import { colorForName } from '@/lib/trades';

/** A face or logo, or initials when there is none or it fails to load. */
export function Avatar({ src, name, className = 'h-11 w-11 text-sm' }: { src?: string | null; name: string; className?: string }) {
  const [failed, setFailed] = useState(false);
  const picture = Boolean(src) && !failed;
  return (
    <span
      style={picture ? undefined : { backgroundColor: colorForName(name) }}
      className={`flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-ink-100 font-display font-semibold text-white ${className}`}
    >
      {picture ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          // A picture can fail before React is listening for onError.
          ref={(image) => {
            if (image?.complete && image.naturalWidth === 0) setFailed(true);
          }}
          src={src!}
          alt=""
          loading="lazy"
          decoding="async"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span aria-hidden="true">{formatInitials(name)}</span>
      )}
    </span>
  );
}
