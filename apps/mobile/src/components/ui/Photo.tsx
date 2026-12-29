import { useState } from 'react';
import { Image, type ImageProps } from 'expo-image';
import { smallPhoto, type PhotoWidth } from '@/src/utils/photo';

/** Without this the copy comes in the older, heavier format. */
const HEADERS = { Accept: 'image/webp,image/*' };

/**
 * An uploaded photo, sent only as large as it is shown: `width` is in real
 * pixels. If the small copy cannot be made, the original is shown; `onError`
 * is called when that fails too.
 */
export function Photo({ uri, width, onError, ...rest }: Omit<ImageProps, 'source' | 'width'> & { uri: string; width: PhotoWidth }) {
  const [noCopy, setNoCopy] = useState<string | null>(null);
  const small = noCopy === uri ? uri : smallPhoto(uri, width);
  return (
    <Image
      contentFit="cover"
      cachePolicy="memory-disk"
      {...rest}
      source={small === uri ? { uri } : { uri: small, headers: HEADERS }}
      onError={(event) => (small === uri ? onError?.(event) : setNoCopy(uri))}
    />
  );
}
