'use client';

import Link from '@/components/link';
import { useId, useState } from 'react';
import { CheckCircle2, PhoneCall } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { PlaceInput } from '@/components/service-input';
import { ApiError, growthApi } from '@/lib/api';
import { visitId } from '@/lib/visit';

interface Props {
  need?: string;
  place?: string;
  className?: string;
  /** They want us to call this business from Google Maps. */
  business?: { id: string; name: string };
}

/** For someone who found nobody: they leave a number and we look for a person. */
export function FindSomeone({ need = '', place = '', className = '', business }: Props) {
  const { translateMessage: tr } = useI18n();
  const id = useId();
  const [form, setForm] = useState({ need, place, phone: '', website: '' });
  const [step, setStep] = useState<'ask' | 'busy' | 'done'>('ask');
  const [error, setError] = useState<string | null>(null);
  const update = (patch: Partial<typeof form>) => setForm((now) => ({ ...now, ...patch }));

  async function send(event: React.FormEvent) {
    event.preventDefault();
    if (!form.need.trim()) return setError('Tell us what you need.');
    if (!form.place.trim()) return setError('Tell us where the job is.');
    if (form.phone.replace(/\D/g, '').length < 9) return setError('Enter your phone number.');
    setStep('busy');
    setError(null);
    try {
      await growthApi.findSomeone({ ...form, website: form.website || undefined, sessionId: visitId(), googlePlaceId: business?.id });
      setStep('done');
    } catch (err) {
      setError(err instanceof ApiError && err.status === 400 ? 'Check your phone number.' : 'Could not send. Try again.');
      setStep('ask');
    }
  }

  if (step === 'done') {
    return (
      <section ref={(box) => box?.scrollIntoView({ block: 'center' })} className={`rounded-3xl bg-ink-100 p-6 text-center sm:p-8 ${className}`} role="status">
        <CheckCircle2 className="mx-auto h-10 w-10 text-ink-950" aria-hidden="true" />
        <h2 className="section-title mt-3">{tr('We got it')}</h2>
        <p className="body-text mt-1">{tr(business ? 'We contact them and call you on this number:' : 'We look for someone and call you on this number:')} <span className="tabular font-semibold text-ink-950">{form.phone}</span></p>
      </section>
    );
  }

  return (
    <section aria-labelledby={`${id}-title`} className={`rounded-3xl bg-ink-100 p-5 sm:p-8 ${className}`}>
      <div className="flex gap-4">
        <span className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-sun text-home-night" aria-hidden="true"><PhoneCall className="h-5 w-5" /></span>
        <div>
          <h2 id={`${id}-title`} className="section-title">{business ? business.name : tr('We will look for someone for you')}</h2>
          <p className="body-text mt-1">{tr(business ? 'Leave your number. We contact them for you and call you back. It is free.' : 'Leave your number. We look for a person who can do it and call you. It is free.')}</p>
        </div>
      </div>
      <form onSubmit={send} noValidate className="mt-5 grid gap-4 sm:grid-cols-2">
        <label className="block sm:col-span-2">
          <span className="label mb-1.5 block">{tr('What do you need?')}</span>
          <input maxLength={300} placeholder={tr('e.g. A plumber for a leaking tap')} value={form.need} onChange={(event) => update({ need: event.target.value })} />
        </label>
        <div>
          <label htmlFor={`${id}-place`} className="label mb-1.5 block">{tr('Where is the job?')}</label>
          <PlaceInput id={`${id}-place`} value={form.place} onChange={(value) => update({ place: value.slice(0, 80) })} />
        </div>
        <label className="block">
          <span className="label mb-1.5 block">{tr('Your phone number')}</span>
          <input type="tel" inputMode="tel" autoComplete="tel" maxLength={30} placeholder="0788 123 456" value={form.phone} onChange={(event) => update({ phone: event.target.value })} />
        </label>
        {/* Only programs see and fill in this one. */}
        <input type="text" name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" value={form.website} onChange={(event) => update({ website: event.target.value })} className="!hidden" />
        <div className="sm:col-span-2">
          {error && <p className="alert alert-error mb-3" role="alert">{tr(error)}</p>}
          <button type="submit" disabled={step === 'busy'} className="btn-primary min-h-12 w-full sm:w-auto">{tr(step === 'busy' ? 'Sending…' : business ? 'Contact them for me' : 'Find someone for me')}</button>
          <p className="mt-2 text-sm text-ink-600">{tr('We use your number only for this job. A person who can do it may also call you.')} <Link href="/privacy" className="underline underline-offset-4">{tr('Privacy Policy')}</Link></p>
        </div>
      </form>
    </section>
  );
}
