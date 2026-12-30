'use client';

import Link from '@/components/link';
import { useLocalPath } from '@/components/locale-provider';

/**
 * A map pin whose centre is a diamond: the place, and the craft.
 * `inverted` is for dark bands.
 */
export function BrandMark({ inverted = false, compact = false }: { inverted?: boolean; compact?: boolean }) {
  return (
    <Link
      href={useLocalPath()('/')}
      aria-label="BII LocalFinder home"
      className={`inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg ${
        inverted ? 'text-white focus-visible:ring-white focus-visible:ring-offset-home-night' : 'text-ink-950'
      }`}
    >
      <svg viewBox="0 0 28 32" className={`h-8 w-7 shrink-0 ${inverted ? 'text-sun' : 'text-brand-700'}`} aria-hidden="true">
        <path
          fill="currentColor"
          fillRule="evenodd"
          d="M14 0c7.7 0 14 6 14 13.6C28 23.500 14 32 14 32S0 23.500 0 13.600C0 6 6.300 0 14 0Zm0 4.600L4.800 13.800 14 23l9.200-9.200L14 4.600Z"
        />
        <path fill="currentColor" d="m14 9 4.800 4.800L14 18.600l-4.800-4.800L14 9Z" />
      </svg>
      {!compact && (
        <span className="font-display text-lg leading-none max-[359px]:text-base tracking-tight">
          <span className="font-bold">BII</span> <span className="font-medium">LocalFinder</span>
        </span>
      )}
    </Link>
  );
}
