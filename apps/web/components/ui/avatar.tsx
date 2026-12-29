'use client';

import { useState } from 'react';
import { Photo } from '@/components/photo';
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
        <Photo src={src!} width={160} alt="" onFail={() => setFailed(true)} className="h-full w-full object-cover" />
      ) : (
        <span aria-hidden="true">{formatInitials(name)}</span>
      )}
    </span>
  );
}
