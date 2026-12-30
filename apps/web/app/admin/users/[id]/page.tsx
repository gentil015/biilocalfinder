'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import { useParams, useRouter } from 'next/navigation';
import { ArrowRight, BadgeCheck, Building2, CalendarDays, ExternalLink, FileCheck2, Mail, MailCheck, MapPin, Pencil, Phone, ShieldCheck, ShieldOff, Star, Trash2, Users, Wallet } from 'lucide-react';
import { adminApi, adminProviderApplicationsApi, ApiError, type AdminProviderDetail, type AdminUserDetail } from '@/lib/api';
import { BackButton } from '@/components/back-button';
import { StatusBadge } from '@/components/status-badge';
import { EmptyState, LoadingBlock, PageHeader, Panel, StatCard } from '@/components/ui/page';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { FinishSetupForm } from '@/components/finish-setup-form';
import { usePrompt } from '@/components/ui/prompt-dialog';

const PROVIDER_TYPES = ['INDIVIDUAL', 'TEAM', 'BUSINESS', 'AGENCY'];

import { formatCurrency } from '@/lib/format';
import { SITE_URL } from '@/lib/seo';
function formatMoney(value: string | number | null | undefined, currency = 'RWF') {
  if (value == null || value === '') return '—';
  const n = Number(value);
  if (!Number.isFinite(n)) return '—';
  return formatCurrency(n, currency, undefined, { maximumFractionDigits: 0 });
}

function formatDate(value: string | null | undefined) {
  return value ? new Date(value).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' }) : '—';
}

function formatDateTime(value: string | null | undefined) {
  return value ? new Date(value).toLocaleString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex flex-wrap justify-between gap-2 border-b border-ink-200 py-2.5 last:border-0">
      <dt className="text-sm text-ink-600">{label}</dt>
      <dd className="text-right text-sm font-medium text-ink-900">{value ?? '—'}</dd>
    </div>
  );
}

function ProviderEditor({
  provider,
  onSaved,
  onCancel,
}: {
  provider: AdminProviderDetail;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [form, setForm] = useState({
    businessName: provider.businessName ?? '',
    providerType: provider.providerType ?? 'INDIVIDUAL',
    phone: provider.phone ?? '',
    description: provider.description ?? '',
    bio: provider.bio ?? '',
    yearsOfExperience: String(provider.yearsOfExperience ?? 0),
    registrationNumber: provider.registrationNumber ?? '',
    representativeName: provider.representativeName ?? '',
    teamSize: provider.teamSize != null ? String(provider.teamSize) : '',
    serviceRadiusKm: String(provider.serviceRadiusKm ?? 10),
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  function update<K extends keyof typeof form>(key: K, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
  }

  async function save(event: React.FormEvent) {
    event.preventDefault();
    setSaving(true);
    setError(null);
    try {
      await adminApi.updateProvider(provider.id, {
        businessName: form.businessName,
        providerType: form.providerType,
        phone: form.phone,
        description: form.description,
        bio: form.bio,
        yearsOfExperience: form.yearsOfExperience === '' ? 0 : Number(form.yearsOfExperience),
        registrationNumber: form.registrationNumber,
        representativeName: form.representativeName,
        teamSize: form.teamSize === '' ? null : Number(form.teamSize),
        serviceRadiusKm: form.serviceRadiusKm === '' ? 0 : Number(form.serviceRadiusKm),
      });
      onSaved();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not save these changes');
    } finally {
      setSaving(false);
    }
  }

  return (
    <form onSubmit={save} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="field">
          <label className="label" htmlFor="provider-business-name">Business name</label>
          <input
            id="provider-business-name"
            required
            value={form.businessName}
            onChange={(event) => update('businessName', event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-type">Provider type</label>
          <select
            id="provider-type"
            value={form.providerType ?? ''}
            onChange={(event) => update('providerType', event.target.value)}
          >
            {PROVIDER_TYPES.map((type) => (
              <option key={type} value={type}>{type.toLowerCase()}</option>
            ))}
          </select>
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-phone">Business phone</label>
          <input
            id="provider-phone"
            value={form.phone}
            onChange={(event) => update('phone', event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-radius">Service radius (km)</label>
          <input
            id="provider-radius"
            type="number"
            min={0}
            max={500}
            value={form.serviceRadiusKm}
            onChange={(event) => update('serviceRadiusKm', event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-years">Years of experience</label>
          <input
            id="provider-years"
            type="number"
            min={0}
            max={80}
            value={form.yearsOfExperience}
            onChange={(event) => update('yearsOfExperience', event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-team-size">Team size</label>
          <input
            id="provider-team-size"
            type="number"
            min={1}
            max={10000}
            value={form.teamSize}
            onChange={(event) => update('teamSize', event.target.value)}
            placeholder="Optional"
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-registration">Registration number</label>
          <input
            id="provider-registration"
            value={form.registrationNumber}
            onChange={(event) => update('registrationNumber', event.target.value)}
          />
        </div>
        <div className="field">
          <label className="label" htmlFor="provider-representative">Representative name</label>
          <input
            id="provider-representative"
            value={form.representativeName}
            onChange={(event) => update('representativeName', event.target.value)}
          />
        </div>
      </div>

      <div className="field">
        <label className="label" htmlFor="provider-description">Business description</label>
        <textarea
          id="provider-description"
          rows={3}
          maxLength={2000}
          value={form.description}
          onChange={(event) => update('description', event.target.value)}
        />
      </div>
      <div className="field">
        <label className="label" htmlFor="provider-bio">About the provider</label>
        <textarea
          id="provider-bio"
          rows={3}
          maxLength={2000}
          value={form.bio}
          onChange={(event) => update('bio', event.target.value)}
        />
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">
          {error}
        </p>
      )}

      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={saving} className="btn-primary">
          {saving ? 'Saving…' : 'Save business details'}
        </button>
        <button type="button" onClick={onCancel} disabled={saving} className="btn-secondary">
          Cancel
        </button>
      </div>
    </form>
  );
}

function ProviderCard({
  provider,
  onChanged,
  onNotice,
  onError,
}: {
  provider: AdminProviderDetail;
  onChanged: () => void;
  onNotice: (message: string) => void;
  onError: (message: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [busy, setBusy] = useState<'verify' | 'unverify' | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { prompt, dialog } = usePrompt();

  const pendingVerification = provider.verifications.find((record: any) => record.status === 'PENDING');
  const latestVerification = pendingVerification ?? provider.verifications[0];
  const isVerified = provider.verificationStatus === 'VERIFIED';

  async function verify() {
    setBusy('verify');
    setError(null);
    try {
      await adminApi.verifyProvider(provider.id);
      onNotice(`${provider.businessName} is now verified.`);
      onChanged();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not verify this provider';
      setError(message);
      onError(message);
    } finally {
      setBusy(null);
    }
  }

  async function unverify() {
    const reason = await prompt({
      title: 'Remove verification?',
      body: `The provider will see your reason, so explain what needs fixing before they can be verified again.`,
      label: `Why are you removing the badge from ${provider.businessName}?`,
      confirmLabel: 'Remove verification',
      minLength: 5,
    });
    if (!reason) return;
    setBusy('unverify');
    setError(null);
    try {
      await adminApi.unverifyProvider(provider.id, reason);
      onNotice(`${provider.businessName} is no longer verified.`);
      onChanged();
    } catch (err) {
      const message = err instanceof ApiError ? err.message : 'Could not remove verification';
      setError(message);
      onError(message);
    } finally {
      setBusy(null);
    }
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="section-title text-ink-950">
              {provider.businessName}
            </h3>
            <StatusBadge status={provider.verificationStatus} />
            <span className="chip px-2 py-0.5 text-xs font-semibold capitalize">
              {provider.providerType?.toLowerCase() ?? 'No type'}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-ink-600">
            <span className="inline-flex items-center gap-1">
              <Building2 className="h-3.5 w-3.5" aria-hidden="true" />
              {provider.workspace?.name ?? 'Workspace'}
            </span>
            <span className="inline-flex items-center gap-1">
              <CalendarDays className="h-3.5 w-3.5" aria-hidden="true" />
              Joined {formatDate(provider.createdAt)}
            </span>
            {provider.location?.city && (
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5" aria-hidden="true" />
                {provider.location.city}
              </span>
            )}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/providers/${provider.id}`} className="btn-secondary btn-sm" target="_blank" rel="noreferrer">
            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
            Public profile
          </Link>
          <button type="button" onClick={() => setEditing((value) => !value)} className="btn-secondary btn-sm">
            <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
            {editing ? 'Close editor' : 'Edit details'}
          </button>
          {isVerified ? (
            <button
              type="button"
              onClick={() => void unverify()}
              disabled={busy !== null}
              className="btn-secondary btn-sm"
            >
              <ShieldOff className="h-3.5 w-3.5" aria-hidden="true" />
              {busy === 'unverify' ? 'Removing…' : 'Remove verification'}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void verify()}
              disabled={busy !== null}
              className="btn-primary btn-sm"
            >
              <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
              {busy === 'verify' ? 'Verifying…' : 'Verify provider'}
            </button>
          )}
          {latestVerification && (
            <Link href={`/admin/verifications/${latestVerification.id}`} className="btn-secondary btn-sm">
              <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
              {pendingVerification ? 'Review submission' : 'Verification history'}
            </Link>
          )}
        </div>
      </div>

      {error && (
        <p role="alert" className="rounded-lg bg-danger-50 px-3 py-2 text-sm text-danger-700">
          {error}
        </p>
      )}

      {editing && (
        <div className="surface-panel p-4">
          <ProviderEditor provider={provider} onSaved={onChanged} onCancel={() => setEditing(false)} />
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <div>
          <dl>
            <Row label="Business phone" value={provider.phone ?? '—'} />
            <Row label="Years of experience" value={provider.yearsOfExperience} />
            <Row label="Service radius" value={`${provider.serviceRadiusKm} km`} />
            <Row label="Registration number" value={provider.registrationNumber ?? '—'} />
            <Row label="Representative" value={provider.representativeName ?? '—'} />
            <Row label="Team size" value={provider.teamSize ?? '—'} />
            <Row label="Onboarding" value={provider.onboardingStep.replace(/_/g, ' ').toLowerCase()} />
          </dl>
        </div>
        <div>
          <dl>
            <Row
              label="Rating"
              value={
                <span className="inline-flex items-center gap-1">
                  <Star className="h-3.5 w-3.5 text-rating-500" aria-hidden="true" />
                  {Number(provider.rating).toFixed(2)} ({provider.reviewCount} reviews)
                </span>
              }
            />
            <Row label="Verified reviews" value={provider.verifiedReviewCount} />
            <Row label="Response rate" value={`${Math.round(Number(provider.responseRate))}%`} />
            <Row label="Response time" value={provider.responseTimeMinutes != null ? `${provider.responseTimeMinutes} min` : '—'} />
            <Row label="Availability" value={provider.availabilityStatus.toLowerCase()} />
            <Row label="Subscription" value={<StatusBadge status={provider.subscriptionStatus} />} />
            <Row label="Badge expires" value={formatDate(provider.verificationExpiresAt)} />
          </dl>
        </div>
      </div>

      {provider.services.length > 0 && (
        <Panel title={`Services (${provider.services.length})`} bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table data-table">
              <thead>
                <tr>
                  <th scope="col">Service</th>
                  <th scope="col">Price</th>
                  <th scope="col">Duration</th>
                  <th scope="col">Status</th>
                </tr>
              </thead>
              <tbody>
                {provider.services.map((service: any) => (
                  <tr key={service.id}>
                    <td className="is-primary">
                      <span className="block font-medium text-ink-900">{service.title || service.service?.name}</span>
                      <span className="block text-sm text-ink-600">
                        {service.service?.category?.name ?? service.service?.name}
                      </span>
                    </td>
                    <td data-label="Price" className="text-sm tabular text-ink-700">
                      {formatMoney(service.basePrice, service.currency)}
                      <span className="block text-sm capitalize text-ink-600">{service.priceType.replace(/_/g, ' ').toLowerCase()}</span>
                    </td>
                    <td data-label="Duration" className="text-sm text-ink-600">{service.duration ?? '—'}</td>
                    <td data-label="Status">
                      <span className={`badge ${service.isActive ? 'badge-success' : 'badge-neutral'}`}>
                        {service.isActive ? 'Active' : 'Inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {provider.verifications.length > 0 && (
        <Panel title="Verification history" bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table data-table">
              <thead>
                <tr>
                  <th scope="col">Type</th>
                  <th scope="col">Status</th>
                  <th scope="col">Submitted</th>
                  <th scope="col">Expires</th>
                  <th scope="col" className="text-right">Review</th>
                </tr>
              </thead>
              <tbody>
                {provider.verifications.map((record: any) => (
                  <tr key={record.id}>
                    <td className="text-sm text-ink-700 is-primary">
                      {record.type.toLowerCase()}
                      {record.serviceOffering && (
                        <span className="block text-sm text-ink-500">
                          {record.serviceOffering.title || record.serviceOffering.service?.name}
                        </span>
                      )}
                    </td>
                    <td data-label="Status"><StatusBadge status={record.status} /></td>
                    <td data-label="Submitted" className="whitespace-nowrap text-sm text-ink-600">{formatDate(record.submittedAt)}</td>
                    <td data-label="Expires" className="whitespace-nowrap text-sm text-ink-600">{formatDate(record.expiresAt)}</td>
                    <td data-label="Review" className="text-right">
                      <Link href={`/admin/verifications/${record.id}`} className="text-link text-sm">
                        Open <ArrowRight className="inline h-3 w-3" aria-hidden="true" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {provider.subscriptions.length > 0 && (
        <Panel title="Subscriptions" bodyClassName="p-0">
          <div className="table-wrap">
            <table className="table data-table">
              <thead>
                <tr>
                  <th scope="col">Plan</th>
                  <th scope="col">Status</th>
                  <th scope="col">Started</th>
                  <th scope="col">Renewal</th>
                </tr>
              </thead>
              <tbody>
                {provider.subscriptions.map((subscription: any) => (
                  <tr key={subscription.id}>
                    <td className="is-primary">
                      <span className="block font-medium text-ink-900">{subscription.plan?.name}</span>
                      <span className="block text-sm text-ink-600">
                        {formatMoney(subscription.plan?.price, subscription.plan?.currency)} ·{' '}
                        {subscription.plan?.billingInterval?.toLowerCase()}
                      </span>
                    </td>
                    <td data-label="Status"><StatusBadge status={subscription.status} /></td>
                    <td data-label="Started" className="text-sm text-ink-600">{formatDate(subscription.startDate)}</td>
                    <td data-label="Renewal" className="text-sm text-ink-600">{formatDate(subscription.renewalDate ?? subscription.endDate)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {dialog}
    </div>
  );
}

export default function AdminUserDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { confirm, dialog } = useConfirm();
  const [data, setData] = useState<AdminUserDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [busy, setBusy] = useState<'status' | 'delete' | 'code' | 'provider' | null>(null);
  const [code, setCode] = useState<{ code: string; phone: string; minutes: number } | null>(null);

  const load = () => {
    setLoading(true);
    adminApi
      .user(id)
      .then((result) => {
        setData({
          ...result,
          providers: Array.isArray(result?.providers)
            ? result.providers.map((provider) => ({
                ...provider,
                services: Array.isArray(provider.services) ? provider.services : [],
                verifications: Array.isArray(provider.verifications) ? provider.verifications : [],
                subscriptions: Array.isArray(provider.subscriptions) ? provider.subscriptions : [],
              }))
            : [],
          providerApplications: Array.isArray(result?.providerApplications) ? result.providerApplications : [],
        });
        setError(null);
      })
      .catch((err) => setError(err instanceof ApiError ? err.message : 'Could not load this account'))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id]);

  async function changeStatus() {
    if (!data) return;
    const nextStatus = data.status === 'SUSPENDED' ? 'ACTIVE' : 'SUSPENDED';
    if (nextStatus === 'SUSPENDED') {
      const ok = await confirm({
        title: `Suspend ${data.firstName} ${data.lastName}?`,
        body: 'They will lose access to their account until you reactivate it.',
        confirmLabel: 'Suspend account',
        destructive: true,
      });
      if (!ok) return;
    }
    setBusy('status');
    setError(null);
    setNotice(null);
    try {
      await adminApi.setUserStatus(data.id, nextStatus);
      setNotice(
        `${data.firstName} ${data.lastName} is now ${nextStatus.toLowerCase()}.`,
      );
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not update this account');
    } finally {
      setBusy(null);
    }
  }

  async function makeProvider() {
    if (!data) return;
    const ok = await confirm({
      title: `Make ${data.firstName} ${data.lastName} a provider?`,
      body: 'Ask them first. They become an individual provider and keep the same login and requests. Clients see them after they add their services, prices and place. You cannot undo this here.',
      confirmLabel: 'Make this person a provider',
    });
    if (!ok) return;
    setBusy('provider');
    setError(null);
    setNotice(null);
    try {
      await adminProviderApplicationsApi.makeProvider(data.id);
      setNotice(`${data.firstName} ${data.lastName} is now a provider. They can log in and add their services, or you can finish setup for them below.`);
      load();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not change this account');
    } finally {
      setBusy(null);
    }
  }

  async function makePasswordCode() {
    if (!data) return;
    const ok = await confirm({
      title: `Make a password code for ${data.firstName}?`,
      body: `Call ${data.phone} yourself and give the code only on that call. Never send it to another number.`,
      confirmLabel: 'Make the code',
    });
    if (!ok) return;
    setBusy('code');
    setError(null);
    try {
      setCode(await adminApi.passwordCode(data.id));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not make a code');
    } finally {
      setBusy(null);
    }
  }

  async function deleteAccount() {
    if (!data) return;
    const contact = data.email || data.phone || data.firstName;
    const ok = await confirm({
      title: 'Delete this account?',
      body: `Deleting deactivates the account and removes personal details, while keeping booking and payment history. This cannot be undone. Type ${contact} to confirm.`,
      confirmLabel: 'Delete account',
      destructive: true,
      requireText: {
        label: data.email ? 'Account email' : 'Account phone or name',
        expected: contact,
        hint: `Type exactly: ${contact}`,
      },
    });
    if (!ok) return;
    setBusy('delete');
    setError(null);
    setNotice(null);
    try {
      await adminApi.deleteUser(data.id);
      router.push('/admin/users');
      router.refresh();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not delete this account');
      setBusy(null);
    }
  }

  if (loading) {
    return (
      <main className="page-workspace py-6 md:py-8">
        <LoadingBlock label="Loading account…" />
      </main>
    );
  }

  if (!data) {
    return (
      <main className="page-workspace py-6 md:py-8">
        <PageHeader title="Account not found" />
        <p className="text-sm text-ink-600">{error ?? 'It may have been removed.'}</p>
        <Link href="/admin/users" className="btn-secondary btn-sm mt-4">
          Back to users
        </Link>
      </main>
    );
  }

  const pendingApplications = data.providerApplications.filter((application) => application.status === 'PENDING');
  const totalBookings = data.providers.reduce((total, provider) => total + provider._count.bookings, 0);
  const totalReviews = data.providers.reduce((total, provider) => total + provider._count.reviews, 0);
  const canSuspend = data.status === 'ACTIVE';
  const canActivate = data.status === 'SUSPENDED';
  const isAdmin = data.role === 'ADMIN';

  return (
    <main className="page-workspace py-6 md:py-8">
      <BackButton variant="link" label="Back to users" fallbackHref="/admin/users" className="mb-3" />

      <PageHeader
        title={`${data.firstName} ${data.lastName}`}
        description={[data.email, data.phone, `joined ${formatDate(data.createdAt)}`].filter(Boolean).join(' · ')}
        actions={
          <>
            <span className="flex items-center gap-2">
              <span className="capitalize text-sm font-semibold text-ink-600">{data.role.toLowerCase()}</span>
              <StatusBadge status={data.status} />
            </span>
            {!isAdmin && (canSuspend || canActivate) && (
              <button
                type="button"
                onClick={() => void changeStatus()}
                disabled={busy !== null}
                className={canSuspend ? 'btn-secondary' : 'btn-primary'}
              >
                {busy === 'status' ? 'Updating…' : canSuspend ? 'Suspend account' : 'Reactivate account'}
              </button>
            )}
          </>
        }
      />

      {error && (
        <div className="alert alert-error mb-4" role="alert">
          {error}
        </div>
      )}
      {notice && (
        <div className="alert alert-success mb-4" role="status">
          {notice}
        </div>
      )}

      <div className="stat-strip">
        <StatCard
          label="Provider profiles"
          value={String(data.providers.length)}
          sub={data.providers.length === 1 ? 'Workspace' : 'Workspaces'}
          tone={data.providers.length > 0 ? 'brand' : 'neutral'}
        />
        <StatCard label="Bookings" value={String(totalBookings)} sub="Across providers" />
        <StatCard label="Reviews" value={String(totalReviews)} sub="Across providers" />
        <StatCard
          label="Reports / disputes"
          value={`${data._count.reportsFiled} / ${data._count.disputesAgainst}`}
          sub="Filed / against them"
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="space-y-5">
          {data.providers.length === 0 && (
            <Panel title="Provider profile">
              <EmptyState
                icon={Users}
                title={isAdmin ? 'This is an admin account' : 'This is a client account'}
                body={
                  pendingApplications.length > 0
                    ? 'They asked to become a provider. Review their application below.'
                    : isAdmin ? 'Admins cannot be providers.' : 'Did they want to offer services? Ask them, then change the account here.'
                }
                action={
                  data.role === 'CLIENT' && data.status === 'ACTIVE' && pendingApplications.length === 0 ? (
                    <button type="button" onClick={() => void makeProvider()} disabled={busy !== null} className="btn-primary">
                      {busy === 'provider' ? 'Changing…' : 'Make this person a provider'}
                    </button>
                  ) : undefined
                }
              />
            </Panel>
          )}

          {data.providers.map((provider) => (
            <Panel key={provider.id} title="Provider profile">
              <ProviderCard
                provider={provider}
                onChanged={load}
                onNotice={setNotice}
                onError={setError}
              />
            </Panel>
          ))}

          {data.role === 'PROVIDER' && data.status === 'ACTIVE' && data.providers.length === 1 &&
            !['COMPLETED', 'VERIFICATION'].includes(data.providers[0].onboardingStep) && (
              <Panel title="Finish setup for this provider">
                <FinishSetupForm
                  key={data.providers[0].id}
                  userId={data.id}
                  provider={data.providers[0]}
                  onDone={(message) => {
                    setNotice(message);
                    setError(null);
                    load();
                    window.scrollTo({ top: 0 });
                  }}
                />
              </Panel>
            )}

          <Panel
            title="Provider applications"
            description={pendingApplications.length > 0 ? `${pendingApplications.length} waiting for a decision.` : undefined}
            bodyClassName={data.providerApplications.length === 0 ? 'p-5 sm:p-6' : 'p-0'}
          >
            {data.providerApplications.length === 0 ? (
              <EmptyState
                icon={FileCheck2}
                title="No applications"
                body="This account has never applied to become a provider."
              />
            ) : (
              <div className="table-wrap">
                <table className="table data-table">
                  <thead>
                    <tr>
                      <th scope="col">Business</th>
                      <th scope="col">Type</th>
                      <th scope="col">Status</th>
                      <th scope="col">Submitted</th>
                      <th scope="col" className="text-right">Review</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.providerApplications.map((application) => (
                      <tr key={application.id}>
                        <td className="is-primary">
                          <span className="block font-medium text-ink-900">{application.businessName}</span>
                          {application.decisionNote && (
                            <span className="block text-sm text-ink-600">{application.decisionNote}</span>
                          )}
                        </td>
                        <td data-label="Type" className="text-sm capitalize text-ink-600">{application.providerType.toLowerCase()}</td>
                        <td data-label="Status"><StatusBadge status={application.status} /></td>
                        <td data-label="Submitted" className="whitespace-nowrap text-sm text-ink-600">{formatDate(application.createdAt)}</td>
                        <td data-label="Review" className="text-right">
                          <Link
                            href={`/admin/provider-applications/${application.id}`}
                            className="btn-secondary btn-sm whitespace-nowrap"
                          >
                            {application.status === 'PENDING' ? 'Review' : 'View'}
                            <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </Panel>

          {!isAdmin && !data.email && data.phone && data.status === 'ACTIVE' && (
            <Panel title="Forgot password">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <p className="max-w-xl text-sm text-ink-600">
                  This account has no email, so it cannot get a code by itself while SMS is not set up. Call {data.phone},
                  check that it is the right person, and give a code. They write it at {SITE_URL.replace(/^https?:\/\//, '')}/reset-password
                </p>
                <button type="button" onClick={() => void makePasswordCode()} disabled={busy !== null} className="btn-secondary">
                  {busy === 'code' ? 'Making…' : 'Make a password code'}
                </button>
              </div>
              {code && (
                <p className="mt-4 rounded-lg bg-ink-100 px-4 py-3 text-sm text-ink-800" role="status">
                  <strong className="tabular block text-2xl tracking-widest text-ink-950">{code.code}</strong>
                  For {code.phone}. It works once, for {code.minutes} minutes.
                </p>
              )}
            </Panel>
          )}

          {!isAdmin && (
            <Panel title="Danger zone">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-sm font-semibold text-ink-900">Delete this account</p>
                  <p className="mt-1 max-w-xl text-sm text-ink-600">
                    Deactivates the account, removes personal and business profile details, and revokes all
                    sessions. Booking, review and payment history is kept for the other party.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => void deleteAccount()}
                  disabled={busy !== null}
                  className="btn-danger"
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  {busy === 'delete' ? 'Deleting…' : 'Delete account'}
                </button>
              </div>
            </Panel>
          )}
        </div>

        <div className="space-y-5">
          <Panel title="Account">
            <dl>
              <Row label="Email" value={<span className="inline-flex items-center gap-1.5">{data.email}{data.emailVerified && <MailCheck className="h-3.5 w-3.5 text-success-600" aria-label="Verified" />}</span>} />
              <Row label="Phone" value={data.phone ?? '—'} />
              <Row label="Role" value={<span className="capitalize">{data.role.toLowerCase()}</span>} />
              <Row label="Status" value={<StatusBadge status={data.status} />} />
              <Row label="Language" value={data.locale} />
              <Row label="Client profile" value={data.clientProfile ? 'Yes' : 'No'} />
              <Row label="Created" value={formatDateTime(data.createdAt)} />
              <Row label="Updated" value={formatDateTime(data.updatedAt)} />
            </dl>
          </Panel>

          {data.clientProfile && (
            <Panel title="Client activity">
              <dl>
                <Row label="Service requests" value={data.clientProfile._count.serviceRequests} />
                <Row label="Bookings" value={data.clientProfile._count.bookings} />
                <Row label="Reviews written" value={data.clientProfile._count.reviews} />
                <Row label="Reports filed" value={data._count.reportsFiled} />
                <Row label="Disputes raised" value={data._count.disputesRaised} />
                <Row label="Disputes against" value={data._count.disputesAgainst} />
              </dl>
              {data.clientProfile.bio && (
                <div className="mt-4 border-t border-ink-200 pt-4">
                  <p className="label">Client bio</p>
                  <p className="whitespace-pre-wrap text-sm text-ink-700">{data.clientProfile.bio}</p>
                </div>
              )}
            </Panel>
          )}

          <Panel title="Quick links">
            <div className="flex flex-col gap-2">
              <Link href={`/admin/provider-applications`} className="btn-secondary btn-sm justify-start">
                <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Provider applications
              </Link>
              <Link href="/admin/verifications" className="btn-secondary btn-sm justify-start">
                <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
                Verification queue
              </Link>
              <Link href="/admin/audit-logs" className="btn-secondary btn-sm justify-start">
                <FileCheck2 className="h-3.5 w-3.5" aria-hidden="true" />
                Audit trail
              </Link>
              <Link href="/admin/subscriptions" className="btn-secondary btn-sm justify-start">
                <Wallet className="h-3.5 w-3.5" aria-hidden="true" />
                Subscriptions
              </Link>
            </div>
          </Panel>

          <Panel title="Contact">
            <div className="space-y-2 text-sm">
              <a href={`mailto:${data.email}`} className="flex items-center gap-2 text-link">
                <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                {data.email}
              </a>
              {data.phone && (
                <a href={`tel:${data.phone}`} className="flex items-center gap-2 text-link">
                  <Phone className="h-3.5 w-3.5" aria-hidden="true" />
                  {data.phone}
                </a>
              )}
            </div>
          </Panel>
        </div>
      </div>
      {dialog}
    </main>
  );
}
