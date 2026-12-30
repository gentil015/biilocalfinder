'use client';

import NextLink from 'next/link';
import type { ComponentProps } from 'react';
import { useLowData } from '@/lib/low-data';

/**
 * Use this in place of next/link. That one loads every page it can see before
 * anyone presses it: quick, but about 100 KB on the home page.
 */
export default function Link(props: ComponentProps<typeof NextLink>) {
  const lowData = useLowData();
  return <NextLink {...props} prefetch={lowData ? false : props.prefetch} />;
}
