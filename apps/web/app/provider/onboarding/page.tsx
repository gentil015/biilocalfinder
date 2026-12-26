'use client';

import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Briefcase, Building, ImagePlus, User, Users, type LucideIcon } from 'lucide-react';
import { ApiError, providerOnboardingApi, type ProviderType } from '@/lib/api';
import { onboardingStepPath } from '@/lib/onboarding';
import { useAuth } from '@/components/auth-provider';
import { useI18n } from '@/components/locale-provider';
import { OnboardingProgress } from '@/components/onboarding-progress';
import { SetupReviewNote } from '@/components/setup-review-note';
import { useOnboardingState } from '@/components/use-onboarding-state';
import { FieldLabel } from '@/components/ui/field-label';
import { LoadingBlock, ErrorState } from '@/components/ui/page';

const TYPES: { type: ProviderType; icon: LucideIcon; label: string }[] = [
  { type: 'INDIVIDUAL', icon: User, label: 'I work alone' },
  { type: 'TEAM', icon: Users, label: 'We are a team' },
  { type: 'BUSINESS', icon: Building, label: 'Registered business' },
  { type: 'AGENCY', icon: Briefcase, label: 'Agency' },
];

export default function ProviderSetupPage() {
  const { translateMessage: tr } = useI18n();
  const { user } = useAuth();
  const router = useRouter();
  const { state, failed, retry } = useOnboardingState();
  const [type, setType] = useState<ProviderType>('INDIVIDUAL');
  const [form, setForm] = useState({ businessName: '', representativeName: '', registrationNumber: '', phone: '', bio: '', logoUrl: '' });
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<'photo' | 'saving' | null>(null);
  const filled = useRef(false);

  const fullName = `${user?.firstName ?? ''} ${user?.lastName ?? ''}`.trim();
  useEffect(() => {
    if (!state || filled.current) return;
    filled.current = true;
    if (state.providerType && TYPES.some((option) => option.type === state.providerType)) setType(state.providerType);
    setForm({
      businessName: state.businessName || fullName,
      representativeName: state.representativeName ?? fullName,
      registrationNumber: state.registrationNumber ?? '',
      phone: state.phone ?? state.accountPhone ?? '',
      bio: state.bio ?? '',
      logoUrl: state.logoUrl ?? '',
    });
  }, [state, fullName]);

  const update = (patch: Partial<typeof form>) => setForm((prev) => ({ ...prev, ...patch }));
  const isCompany = type === 'BUSINESS' || type === 'AGENCY';

  async function uploadPhoto(file: File) {
    setBusy('photo');
    setError(null);
    try {
      update({ logoUrl: (await providerOnboardingApi.uploadLogo(file)).url });
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('This photo could not be uploaded:') + ' ' + file.name);
    } finally {
      setBusy(null);
    }
  }

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    if (!form.businessName.trim()) return setError(tr('Enter the name clients will see.'));
    if (isCompany && !form.representativeName.trim()) return setError(tr('Enter the name of the person in charge.'));
    if (isCompany && !form.registrationNumber.trim()) return setError(tr('Enter your business registration number (TIN).'));
    setBusy('saving');
    setError(null);
    try {
      await providerOnboardingApi.selectType(type);
      const saved = await providerOnboardingApi.updateProfile({
        businessName: form.businessName.trim(),
        representativeName: isCompany ? form.representativeName.trim() : undefined,
        registrationNumber: isCompany ? form.registrationNumber.trim() : undefined,
        phone: form.phone.trim() || undefined,
        bio: form.bio.trim() || undefined,
        logoUrl: form.logoUrl || undefined,
      });
      router.push(onboardingStepPath(saved.onboardingStep));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : tr('Could not save. Try again.'));
      setBusy(null);
    }
  }

  if (failed) {
    return (
      <ErrorState title="We could not load your details." onRetry={retry} />
    );
  }
  if (!state) return <LoadingBlock label={tr('Loading…')} />;

  return (
    <>
      <OnboardingProgress step={1} total={2} />
      <h1 className="page-title">{tr('About you')}</h1>
      <p className="mt-1.5 text-ink-600">{tr('This is what clients see. You can change it later.')}</p>
      <div className="mt-5"><SetupReviewNote state={state} /></div>

      <form onSubmit={submit} noValidate className="surface-card mt-5 space-y-6 p-5 sm:p-6">
        <fieldset>
          <legend className="mb-2 text-sm font-semibold text-ink-900">{tr('How do you work?')}</legend>
          <div className="grid grid-cols-2 gap-2">
            {TYPES.map(({ type: value, icon: Icon, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={type === value}
                onClick={() => setType(value)}
                className={`flex min-h-14 items-center gap-2.5 rounded-lg border px-3 text-left text-sm font-semibold ${
                  type === value ? 'border-brand-700 bg-brand-50 text-brand-800 ring-1 ring-brand-700' : 'border-ink-300 text-ink-800 hover:border-ink-500'
                }`}
              >
                <Icon className="h-5 w-5 shrink-0" aria-hidden="true" />
                {tr(label)}
              </button>
            ))}
          </div>
        </fieldset>

        <div>
          <FieldLabel htmlFor="name" label={tr(type === 'INDIVIDUAL' ? 'Your name or business name' : 'Name clients will see')} />
          <input id="name" maxLength={150} value={form.businessName} onChange={(event) => update({ businessName: event.target.value })} />
        </div>

        {isCompany && (
          <>
          <div>
            <FieldLabel htmlFor="representative" label={tr('Person in charge')} />
            <input id="representative" maxLength={150} value={form.representativeName} onChange={(event) => update({ representativeName: event.target.value })} />
          </div>
          <div>
            <FieldLabel htmlFor="registration" label={tr('Business registration number (TIN)')} />
            <input id="registration" maxLength={60} value={form.registrationNumber} onChange={(event) => update({ registrationNumber: event.target.value })} />
            <p className="mt-1.5 text-sm text-ink-600">{tr('Only we see this. We check it before clients can find you.')}</p>
          </div>
          </>
        )}

        <div>
          <FieldLabel htmlFor="phone" label={tr('Phone number')} optional />
          <input id="phone" type="tel" inputMode="tel" autoComplete="tel" maxLength={30} value={form.phone} onChange={(event) => update({ phone: event.target.value })} />
          <p className="mt-1.5 text-sm text-ink-600">{tr('Shared with a client only after you agree on a job.')}</p>
        </div>

        <div>
          <FieldLabel htmlFor="bio" label={tr('Tell clients about your work')} optional />
          <textarea
            id="bio"
            rows={3}
            maxLength={2000}
            placeholder={tr('e.g. Electrician for 8 years. Homes and shops.')}
            value={form.bio}
            onChange={(event) => update({ bio: event.target.value })}
          />
        </div>

        <label className="flex cursor-pointer items-center gap-4 rounded-lg focus-within:ring-2 focus-within:ring-brand-600/25">
          <span className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden rounded-lg border border-dashed border-ink-300 bg-ink-50 text-brand-700">
            {form.logoUrl ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={form.logoUrl} alt="" className="h-full w-full object-cover" />
            ) : (
              <ImagePlus className="h-6 w-6" aria-hidden="true" />
            )}
          </span>
          <span className="text-sm font-semibold text-brand-700">
            {tr(busy === 'photo' ? 'Uploading…' : form.logoUrl ? 'Change photo' : 'Add a photo or logo (optional)')}
          </span>
          <input
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="sr-only"
            onChange={(event) => {
              const file = event.target.files?.[0];
              event.target.value = '';
              if (file) void uploadPhoto(file);
            }}
          />
        </label>

        {error && (
          <div className="alert alert-error" role="alert">
          {error}
          </div>
        )}
        <button type="submit" disabled={busy !== null} className="btn-primary min-h-12 w-full">
          {tr(busy === 'saving' ? 'Saving…' : 'Continue')}
        </button>
      </form>
    </>
  );
}
