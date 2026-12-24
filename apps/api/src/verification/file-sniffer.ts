// Identifies a file by its leading bytes instead of trusting the client's
// Content-Type header. Verification documents are sensitive and reviewed by
// staff, so a renamed .exe/.html must not get in.
export type SniffedMime =
  | 'image/jpeg'
  | 'image/png'
  | 'image/webp'
  | 'application/pdf'
  | 'video/mp4'
  | 'video/webm'
  | 'video/quicktime'
  | 'audio/mp4'
  | 'audio/webm';

/**
 * Voice notes share their container with video (MP4 and WebM), so the bytes
 * alone cannot tell them apart. The declared type only ever picks audio over
 * video inside a container that was already recognised.
 */
export function sniffMessageMime(buf: Buffer, declaredMime?: string): SniffedMime | null {
  const mime = sniffMime(buf);
  const declaredAudio = !!declaredMime?.toLowerCase().startsWith('audio/');
  if (mime === 'video/webm' && declaredAudio) return 'audio/webm';
  if (mime === 'video/mp4' && (declaredAudio || buf.subarray(8, 11).toString('ascii') === 'M4A')) return 'audio/mp4';
  return mime;
}

export function sniffMime(buf: Buffer, _declaredMime?: string): SniffedMime | null {
  if (buf.length >= 3 && buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return 'image/jpeg';
  if (buf.length >= 8 && buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))) {
    return 'image/png';
  }
  if (buf.length >= 12 && buf.subarray(0, 4).toString('ascii') === 'RIFF' && buf.subarray(8, 12).toString('ascii') === 'WEBP') {
    return 'image/webp';
  }
  if (buf.length >= 5 && buf.subarray(0, 5).toString('ascii') === '%PDF-') return 'application/pdf';
  if (buf.length >= 12 && buf.subarray(4, 8).toString('ascii') === 'ftyp') {
    const brand = buf.subarray(8, 12).toString('ascii');
    return brand === 'qt  ' ? 'video/quicktime' : 'video/mp4';
  }
  if (buf.length >= 4 && buf[0] === 0x1a && buf[1] === 0x45 && buf[2] === 0xdf && buf[3] === 0xa3) {
    return 'video/webm';
  }
  return null;
}
