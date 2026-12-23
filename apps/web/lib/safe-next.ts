/**
 * A `?next=` value that is safe to navigate to, or null.
 *
 * Browsers read `/\evil.com` and `/<tab>/evil.com` the same as `//evil.com`,
 * so checking for a leading `//` alone still allows leaving the site.
 */
export function safeNextPath(value: string | null | undefined): string | null {
  if (!value || !value.startsWith('/') || value.startsWith('//')) return null;
  // eslint-disable-next-line no-control-regex
  return /[\\\u0000-\u001f\u007f]/.test(value) ? null : value;
}
