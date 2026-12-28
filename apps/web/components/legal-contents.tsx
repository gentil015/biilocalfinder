import { ChevronDown } from 'lucide-react';

/** Folded on a phone, always open beside the text on a computer. */
export function LegalContents({ label, items }: { label: string; items: { href: string; number: number; title: string }[] }) {
  const list = (
    <ol>
      {items.map(({ href, number, title }) => (
        <li key={number}>
          <a href={href} className="flex min-h-11 items-center gap-2.5 text-md text-ink-700 hover:text-ink-950 hover:underline">
            <span className="tabular w-6 shrink-0 text-right text-ink-600">{number}.</span>
            {title}
          </a>
        </li>
      ))}
    </ol>
  );
  return (
    <>
      <details className="group surface-card lg:hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 font-semibold text-ink-950 [&::-webkit-details-marker]:hidden">
          {label}
          <ChevronDown className="h-5 w-5 text-ink-500 transition-transform group-open:rotate-180" aria-hidden="true" />
        </summary>
        <nav aria-label={label} className="border-t border-ink-200 px-3 py-2">{list}</nav>
      </details>
      <nav aria-label={label} className="sticky top-24 hidden max-h-[calc(100dvh-8rem)] overflow-y-auto lg:block">
        <h2 className="card-title mb-2">{label}</h2>
        {list}
      </nav>
    </>
  );
}
