'use client';

import { useState } from 'react';
import type { ProviderSearchItem } from '@/lib/api';
import { formatInitials } from '@/lib/format';

export function ProviderAvatar({
  provider,
  className = '',
}: {
  provider: Pick<ProviderSearchItem, 'avatarUrl' | 'businessName'>;
  className?: string;
}) {
  const [failed, setFailed] = useState(false);
  const initials = formatInitials(provider.businessName);

  return (
    <span
      className={`relative flex shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 to-brand-900 text-white ${className}`}
    >
      {provider.avatarUrl && !failed ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={provider.avatarUrl}
          alt=""
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <span className="font-display text-lg font-extrabold">{initials}</span>
      )}
    </span>
  );
}
