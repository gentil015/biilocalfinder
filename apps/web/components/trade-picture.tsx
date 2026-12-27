import { tradeFor } from '@/lib/trades';

/** What a trade looks like, on a grey tile. Give it a size and corners. */
export function TradePicture({ words, className = '' }: { words: (string | null | undefined)[]; className?: string }) {
  const { image, icon: Icon } = tradeFor(...words);
  return (
    <span className={`picture-tile ${className}`} aria-hidden="true">
      {image ? (
        // eslint-disable-next-line @next/next/no-img-element
        <img src={image} alt="" width={420} height={420} loading="lazy" decoding="async" className="h-full w-full object-contain p-[4%] transition-transform duration-200 group-hover:scale-105" />
      ) : (
        Icon && <Icon className="h-2/5 w-2/5 text-ink-700" strokeWidth={1.5} />
      )}
    </span>
  );
}
