'use client';
import { useI18n } from '@/components/locale-provider';
import { useId, useState } from 'react';
import { growthApi } from '@/lib/api';
import { COUNTRIES, DEFAULT_COUNTRY } from '@/lib/countries';

type Status = { tone: 'success' | 'error'; message: string } | null;

export function GlobalWaitlistForm() {
  const { translateMessage: tr } = useI18n();
  const [form, setForm] = useState({
    email: '',
    countryCode: DEFAULT_COUNTRY,
    city: '',
    role: 'customer' as 'customer' | 'provider',
  });
  const [status, setStatus] = useState<Status>(null);
  const [loading, setLoading] = useState(false);
  const emailId = useId();
  const countryId = useId();
  const cityId = useId();
  const roleId = useId();

  async function onSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (loading) return;
    setLoading(true);
    setStatus(null);
    try {
      await growthApi.joinWaitlist(form);
      setStatus({
        tone: 'success',
        message: 'Thanks — we will email you when providers go live near you.',
      });
      setForm((current) => ({ ...current, city: '' }));
    } catch {
      setStatus({
        tone: 'error',
        message: 'We could not save that just now. Check your connection and try again.',
      });
    } finally {
      setLoading(false);
    }
  }

  return (
    <form className="mt-5 grid gap-4 sm:grid-cols-2" onSubmit={onSubmit}>
      <div className="sm:col-span-2">
        <label htmlFor={emailId} className="label">
          {tr('Email address')}{' '}<span className="text-danger-700">*</span>
        </label>
        <input
          id={emailId}
          required
          type="email"
          inputMode="email"
          autoComplete="email"
          spellCheck={false}
          placeholder="you@example.com"
          value={form.email}
          onChange={(e) => setForm({ ...form, email: e.target.value })}
        />
      </div>

      <div>
        <label htmlFor={countryId} className="label">
          {tr('Country')}
        </label>
        <select
          id={countryId}
          value={form.countryCode}
          onChange={(e) => setForm({ ...form, countryCode: e.target.value })}
        >
          {COUNTRIES.map((country) => (
            <option key={country.code} value={country.code}>
              {country.name}
            </option>
          ))}
        </select>
      </div>

      <div>
        <label htmlFor={cityId} className="label">
          {tr('City')}{' '}<span className="text-danger-700">*</span>
        </label>
        <input
          id={cityId}
          required
          autoComplete="address-level2"
          placeholder={tr('e.g. Nairobi')}
          value={form.city}
          onChange={(e) => setForm({ ...form, city: e.target.value })}
        />
      </div>

      <div className="sm:col-span-2">
        <label htmlFor={roleId} className="label">
          {tr('I am joining as')}
        </label>
        <select
          id={roleId}
          value={form.role}
          onChange={(e) => setForm({ ...form, role: e.target.value as 'customer' | 'provider' })}
        >
          <option value="customer">{tr('Someone who needs services')}</option>
          <option value="provider">{tr('A service provider')}</option>
        </select>
      </div>

      <button disabled={loading} className="btn-primary sm:col-span-2" type="submit">
        {loading ? tr('Saving…') : tr('Notify me when my area opens')}
      </button>

      {status && (
        <p
          role={status.tone === 'error' ? 'alert' : 'status'}
          aria-live="polite"
          className={`alert sm:col-span-2 ${status.tone === 'error' ? 'alert-error' : 'alert-success'}`}
        >
          {tr(status.message)}
        </p>
      )}
    </form>
  );
}
