import { BrandMark } from '@/components/brand-mark';

/** Setup shows only the step at hand, but still says whose site this is. */
export default function OnboardingLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="min-h-screen bg-canvas">
      <header className="border-b border-ink-200/70 bg-surface">
        <div className="mx-auto flex h-14 max-w-xl items-center px-4 sm:px-6">
          <BrandMark />
        </div>
      </header>
      <main className="mx-auto w-full max-w-xl px-4 py-6 sm:px-6 md:py-10">{children}</main>
    </div>
  );
}
