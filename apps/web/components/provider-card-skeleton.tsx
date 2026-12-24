/** Same shape as ProviderCard, so nothing jumps when the results arrive. */
export function ProviderCardSkeleton() {
  return (
    <div className="surface-card" aria-hidden="true">
      <div className="flex gap-4 p-4">
        <div className="skeleton h-[72px] w-[72px] shrink-0 sm:h-24 sm:w-24" />
        <div className="flex-1 space-y-2.5 pt-1">
          <div className="skeleton h-5 w-3/5" />
          <div className="skeleton h-4 w-4/5" />
          <div className="skeleton h-4 w-2/5" />
        </div>
      </div>
      <div className="flex min-h-[52px] items-center border-t border-ink-200 px-4">
        <div className="skeleton h-4 w-28" />
      </div>
    </div>
  );
}
