'use client';

import { useEffect, useId, useState } from 'react';
import { servicesApi } from '@/lib/api';
import { useI18n } from '@/components/locale-provider';

let cache: Promise<string[]> | null = null;
function serviceNames() {
  cache ??= servicesApi
    .list()
    .then((list: any[]) => [...new Set((list ?? []).map((service) => service?.name).filter(Boolean))] as string[])
    .catch(() => {
      cache = null; // try again the next time someone types
      return [];
    });
  return cache;
}

/** What are you looking for? Suggests our real services while you type. */
export function ServiceInput({
  id,
  value,
  onChange,
  onPick,
  placeholder,
  className = 'input',
}: {
  id: string;
  value: string;
  onChange: (value: string) => void;
  /** A suggestion was chosen. */
  onPick?: (value: string) => void;
  placeholder?: string;
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  const uid = useId();
  const [services, setServices] = useState<string[]>([]);
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const typed = value.trim().toLowerCase();

  useEffect(() => {
    if (!open) return; // a visitor who never types downloads nothing
    let cancelled = false;
    void serviceNames().then((names) => !cancelled && setServices(names));
    return () => {
      cancelled = true;
    };
  }, [open]);

  const matches = typed.length > 1 ? services.filter((name) => name.toLowerCase().includes(typed) && name.toLowerCase() !== typed).slice(0, 6) : [];
  const listOpen = open && matches.length > 0;

  function pick(name: string) {
    onChange(name);
    setOpen(false);
    setActive(-1);
    onPick?.(name);
  }

  function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {
    if (!listOpen) return;
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      setActive((index) => (index + 1) % matches.length);
    } else if (event.key === 'ArrowUp') {
      event.preventDefault();
      setActive((index) => (index <= 0 ? matches.length - 1 : index - 1));
    } else if (event.key === 'Enter' && matches[active]) {
      event.preventDefault();
      pick(matches[active]);
    } else if (event.key === 'Escape') {
      setOpen(false);
    }
  }

  return (
    <div className="relative">
      <input
        id={id}
        value={value}
        onChange={(event) => {
          onChange(event.target.value);
          setOpen(true);
          setActive(-1);
        }}
        onFocus={() => setOpen(true)}
        onBlur={() => window.setTimeout(() => setOpen(false), 150)}
        onKeyDown={onKeyDown}
        role="combobox"
        aria-expanded={listOpen}
        aria-controls={`${uid}-list`}
        aria-autocomplete="list"
        aria-activedescendant={listOpen && active >= 0 ? `${uid}-${active}` : undefined}
        placeholder={placeholder}
        autoComplete="off"
        enterKeyHint="search"
        maxLength={500}
        className={className}
      />
      {listOpen && (
        <ul
          id={`${uid}-list`}
          role="listbox"
          aria-label={tr('Suggestions')}
          className="absolute inset-x-0 top-full z-40 mt-1 overflow-hidden rounded-xl border border-ink-300 bg-surface py-1 text-left shadow-xl"
        >
          {matches.map((name, index) => (
            <li
              key={name}
              id={`${uid}-${index}`}
              role="option"
              aria-selected={index === active}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => pick(name)}
              className={`flex min-h-11 cursor-pointer items-center px-4 text-md text-ink-900 ${index === active ? 'bg-brand-50' : 'hover:bg-ink-50'}`}
            >
              {name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

const PLACES = ['Kigali', 'Gasabo', 'Kicukiro', 'Nyarugenge', 'Huye', 'Musanze', 'Rubavu', 'Muhanga', 'Rwamagana', 'Karongi', 'Rusizi', 'Nyagatare', 'Bugesera'];

/** Free text, because the search looks the place up; the common ones are offered. */
export function PlaceInput({ id, value, onChange, className = 'input' }: { id: string; value: string; onChange: (value: string) => void; className?: string }) {
  const { translateMessage: tr } = useI18n();
  const listId = useId();
  return (
    <>
      <input
        id={id}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        list={listId}
        placeholder={tr('e.g. Kigali')}
        autoComplete="address-level2"
        enterKeyHint="search"
        className={className}
      />
      <datalist id={listId}>
        {PLACES.map((place) => (
          <option key={place} value={place} />
        ))}
      </datalist>
    </>
  );
}
