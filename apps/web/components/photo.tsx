'use client';

import { useState, type ImgHTMLAttributes } from 'react';
import { smallPhoto, type PhotoWidth } from '@/lib/photo';

/**
 * An uploaded photo, sent only as large as it is shown: `width` is in real
 * pixels, about twice its size on the page. If the small copy cannot be made,
 * the original is shown; `onFail` is called when that fails too.
 */
export function Photo({
  src,
  width,
  alt,
  first = false,
  onFail,
  onSize,
  ...rest
}: Omit<ImgHTMLAttributes<HTMLImageElement>, 'src' | 'width' | 'alt' | 'onLoad' | 'onError' | 'loading'> & {
  src: string;
  width: PhotoWidth;
  alt: string;
  /** The main picture of the page: fetched at once, before the rest. */
  first?: boolean;
  onFail?: () => void;
  onSize?: (image: HTMLImageElement) => void;
}) {
  const [noCopy, setNoCopy] = useState<string | null>(null);
  const shown = noCopy === src ? src : smallPhoto(src, width);
  const failed = () => (shown === src ? onFail?.() : setNoCopy(src));
  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      decoding="async"
      loading={first ? 'eager' : 'lazy'}
      fetchPriority={first ? 'high' : undefined}
      {...rest}
      // A picture can load or fail before React is listening.
      ref={(image) => {
        if (!image?.complete || image.getAttribute('src') !== shown) return;
        if (image.naturalWidth === 0) failed();
        else onSize?.(image);
      }}
      src={shown}
      alt={alt}
      onLoad={(event) => onSize?.(event.currentTarget)}
      onError={failed}
    />
  );
}
