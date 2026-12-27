/** Same shape as ProviderCard, so nothing jumps when the results arrive. */
export function ProviderCardSkeleton({ tall = false }: { tall?: boolean }) {
  return (
    <div className={`surface-card flex h-full overflow-hidden ${tall ? 'flex-col' : 'flex-row sm:flex-col'}`} aria-hidden="true">
      <div className={`skeleton shrink-0 !rounded-none ${tall ? 'aspect-square w-full sm:aspect-[5/4]' : 'w-28 self-stretch sm:aspect-[5/4] sm:w-full'}`} />
      <div className="flex-1 space-y-2.5 p-4">
        <div className="skeleton h-5 w-3/5" />
        <div className="skeleton h-4 w-4/5" />
        <div className="skeleton h-4 w-2/5" />
        <div className="skeleton !mt-6 h-4 w-28" />
      </div>
    </div>
  );
}
