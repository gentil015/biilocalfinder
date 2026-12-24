'use client';

import { useState, type InputHTMLAttributes, type ReactNode } from 'react';
import { Briefcase, Eye, EyeOff, LoaderCircle, Search } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';

export function PasswordField({
  id,
  label,
  hint,
  aside,
  ...input
}: { id: string; label: string; hint?: string; aside?: ReactNode } & InputHTMLAttributes<HTMLInputElement>) {
  const { t } = useI18n();
  const [shown, setShown] = useState(false);
  return (
    <div>
      <div className="flex items-end justify-between gap-3">
        <label htmlFor={id} className="auth-label">
          {label}
        </label>
        {aside}
      </div>
      <div className="relative">
        <input
          {...input}
          id={id}
          type={shown ? 'text' : 'password'}
          aria-describedby={hint ? `${id}-hint` : undefined}
          className="auth-input auth-input-with-toggle"
        />
        <button
          type="button"
          onClick={() => setShown((value) => !value)}
          aria-label={shown ? t('auth.hidePassword') : t('auth.showPassword')}
          aria-pressed={shown}
          className="icon-btn absolute right-0.5 top-0.5"
        >
          {shown ? <EyeOff className="h-5 w-5" aria-hidden="true" /> : <Eye className="h-5 w-5" aria-hidden="true" />}
        </button>
      </div>
      {hint && (
        <p id={`${id}-hint`} className="hint">
          {hint}
        </p>
      )}
    </div>
  );
}

export function FormError({ children }: { children: ReactNode }) {
  if (!children) return null;
  return (
    <div className="alert alert-error" role="alert">
      {children}
    </div>
  );
}

export function SubmitButton({ busy, busyLabel, disabled, children }: { busy: boolean; busyLabel: string; disabled?: boolean; children: ReactNode }) {
  return (
    <button type="submit" disabled={busy || disabled} className="auth-submit">
      {busy && <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" />}
      {busy ? busyLabel : children}
    </button>
  );
}

/** Client or provider. Real radio buttons, so the keyboard works as expected. */
export function RoleChoice({
  value,
  onChange,
  legend,
  labels,
}: {
  value: 'CLIENT' | 'PROVIDER';
  onChange: (role: 'CLIENT' | 'PROVIDER') => void;
  legend: string;
  labels: Record<'CLIENT' | 'PROVIDER', { label: string; hint: string }>;
}) {
  return (
    <fieldset>
      <legend className="auth-label">{legend}</legend>
      <div className="divide-y divide-ink-200 overflow-hidden rounded-2xl border border-ink-300">
        {(['CLIENT', 'PROVIDER'] as const).map((role) => {
          const Icon = role === 'CLIENT' ? Search : Briefcase;
          return (
            <label
              key={role}
              className={`flex cursor-pointer items-center gap-3 px-4 py-3 transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-brand-600 ${
                value === role ? 'bg-brand-50' : 'hover:bg-ink-50'
              }`}
            >
              <Icon className="h-5 w-5 shrink-0 text-brand-700" aria-hidden="true" />
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-ink-950">{labels[role].label}</span>
                <span className="block text-sm text-ink-600">{labels[role].hint}</span>
              </span>
              <input type="radio" name="role" value={role} checked={value === role} onChange={() => onChange(role)} className="focus-visible:!ring-0" />
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
