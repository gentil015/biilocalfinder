'use client';

import { useI18n } from '@/components/locale-provider';
import { useEffect, useState } from 'react';
import { AlertCircle, BadgeCheck, Building2, Mail, ShieldCheck, UploadCloud, type LucideIcon, Check } from 'lucide-react';
import { verificationApi, providersApi, ApiError } from '@/lib/api';
import { ContactVerificationPanel } from '@/components/contact-verification-panel';
import { PageHeader, Panel, LoadingBlock, EmptyState } from '@/components/ui/page';
import { ProviderProfileNav } from '@/components/provider-profile-nav';

const IDENTITY_DOC_OPTIONS = [
  { value: 'NATIONAL_ID', label: 'National ID' },
  { value: 'PASSPORT', label: 'Passport' },
  { value: 'DRIVING_LICENSE', label: 'Driving licence' },
];
const BUSINESS_DOC_OPTIONS = [
  { value: 'BUSINESS_REGISTRATION', label: 'Business registration' },
  { value: 'TAX_CERTIFICATE', label: 'Tax certificate' },
];
const LICENCE_DOC_OPTIONS = [
  { value: 'PROFESSIONAL_LICENSE', label: 'Professional licence' },
  { value: 'CERTIFICATE', label: 'Certificate' },
];

// A second licence for the same service waits until we decided on the first.
const KEEPS_ITS_LICENCE = ['PENDING', 'VERIFIED', 'SUSPENDED'];

// Overall + per-record status → badge tone, grouped by meaning rather than
// by enum order: verified is green, awaiting review is amber, anything
// blocked is red, and quiet states recede to neutral.
const STATUS_BADGE: Record<string, string> = {
  VERIFIED: 'badge-success',
  PENDING: 'badge-warning',
  REJECTED: 'badge-danger',
  SUSPENDED: 'badge-danger',
  EXPIRED: 'badge-neutral',
  UNVERIFIED: 'badge-neutral',
};

function statusBadge(status: string, tr: (text: string) => string) {
  return (
    <span className={`badge ${STATUS_BADGE[status] ?? 'badge-neutral'}`}>
      {tr(status.charAt(0) + status.slice(1).replace(/_/g, ' ').toLowerCase())}
    </span>
  );
}

function SubmitForm({
  type,
  docOptions,
  services = [],
  onSubmitted,
}: {
  type: 'IDENTITY' | 'BUSINESS' | 'SERVICE';
  docOptions: { value: string; label: string }[];
  /** The services a licence can be for. */
  services?: { id: string; name: string }[];
  onSubmitted: () => void;
}) {
  const { translateMessage: tr } = useI18n();
  const [legalName, setLegalName] = useState('');
  const [referenceNumber, setReferenceNumber] = useState('');
  const [serviceId, setServiceId] = useState(services[0]?.id ?? '');
  const [docType, setDocType] = useState(docOptions[0].value);
  const [documents, setDocuments] = useState<{ storageKey: string; documentType: string; name: string }[]>([]);
  const [uploading, setUploading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleFile(file: File | null) {
    if (!file) return;
    setUploading(true);
    setError(null);
    try {
      const result = await verificationApi.uploadDocument(file);
      setDocuments((prev) => [...prev, { storageKey: result.storageKey, documentType: docType, name: file.name }]);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not upload document');
    } finally {
      setUploading(false);
    }
  }

  async function submit() {
    if (documents.length === 0) {
      setError('Attach at least one document');
      return;
    }
    setSubmitting(true);
    setError(null);
    try {
      await verificationApi.submit({
        type,
        ...(type === 'SERVICE' ? { serviceOfferingId: serviceId } : {}),
        legalName: legalName.trim() || undefined,
        referenceNumber: referenceNumber.trim() || undefined,
        documents: documents.map(({ storageKey, documentType }) => ({ storageKey, documentType })),
      });
      onSubmitted();
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'Could not submit your verification');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="grid gap-4 sm:grid-cols-2">
      {type === 'SERVICE' && (
        <div className="field sm:col-span-2">
          <label htmlFor="licence-service" className="label">
            {tr('Which service is it for?')}
          </label>
          <select id="licence-service" value={serviceId} onChange={(e) => setServiceId(e.target.value)}>
            {services.map((service) => (
              <option key={service.id} value={service.id}>
                {tr(service.name)}
              </option>
            ))}
          </select>
        </div>
      )}
      <div className="field sm:col-span-2">
        <label htmlFor={`${type}-legal-name`} className="label">
          {tr("Legal name")} <span className="font-normal text-ink-500">{tr('(as on document)')}</span>
        </label>
        <input
          id={`${type}-legal-name`}
          value={legalName}
          onChange={(e) => setLegalName(e.target.value)}
        />
      </div>

      {type !== 'IDENTITY' && (
        <div className="field sm:col-span-2">
          <label htmlFor={`${type}-ref`} className="label">
            {tr(type === 'BUSINESS' ? 'Business registration number' : 'Licence number')}
          </label>
          <input
            id={`${type}-ref`}
            maxLength={100}
            value={referenceNumber}
            onChange={(e) => setReferenceNumber(e.target.value)}
          />
        </div>
      )}

      <div className="field">
        <label htmlFor={`${type}-doc-type`} className="label">
          {tr("Document type")}
        </label>
        <select
          id={`${type}-doc-type`}
          value={docType}
          onChange={(e) => setDocType(e.target.value)}
        >
          {docOptions.map((o) => (
            <option key={o.value} value={o.value}>
              {tr(o.label)}
            </option>
          ))}
        </select>
      </div>

      <label className="flex h-full min-h-[2.625rem] cursor-pointer items-center justify-center gap-2 rounded-lg border border-dashed border-ink-300 bg-ink-50/50 px-3 py-2.5 text-sm font-medium text-ink-600 hover:border-brand-400 hover:text-brand-700 sm:row-span-2">
        <UploadCloud className="h-4 w-4" aria-hidden="true" />
        {uploading ? tr('Uploading…') : tr('Upload a photo or PDF')}
        <input
          type="file"
          accept="image/jpeg,image/png,image/webp,application/pdf"
          hidden
          onChange={(e) => handleFile(e.target.files?.[0] ?? null)}
        />
      </label>

      {documents.length > 0 && (
        <ul className="space-y-1 sm:col-span-2">
          {documents.map((d, i) => (
            <li key={i} className="flex items-center gap-1.5 text-sm text-ink-600">
              <BadgeCheck className="h-3.5 w-3.5 shrink-0 text-success-600" aria-hidden="true" />
              {tr(docOptions.find((o) => o.value === d.documentType)?.label ?? d.documentType)} — {d.name}
            </li>
          ))}
        </ul>
      )}

      {error && (
        <p className="error-text sm:col-span-2" role="alert">
          {tr(error)}
        </p>
      )}

      <button
        onClick={submit}
        disabled={submitting || uploading}
        className="btn-primary w-full sm:col-span-full"
      >
        {submitting ? tr('Submitting…') : tr('Submit for review')}
      </button>
    </div>
  );
}

export default function ProviderVerificationPage() {
  const { translateMessage: tr, formats } = useI18n();
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const refresh = () => {
    setLoadError(false);
    return verificationApi
      .myStatus()
      .then(setData)
      .catch(() => setLoadError(true))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    refresh();
  }, []);

  if (loading)
    return (
      <main className="page-narrow py-6 md:py-10">
        <LoadingBlock label={tr("Loading verification status…")} />
      </main>
    );
  if (loadError || !data)
    return (
      <main className="page-narrow py-6 md:py-10">
        <EmptyState
          icon={AlertCircle}
          title={tr("We couldn’t load your verification status")}
          body={tr("Check your connection and try again.")}
          action={
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                void refresh();
              }}
              className="btn-primary btn-sm"
            >
              {tr("Try again")}
            </button>
          }
        />
      </main>
    );

  const identity = data.records.find((r: any) => r.type === 'IDENTITY' && !r.offering);
  const business = data.records.find((r: any) => r.type === 'BUSINESS' && !r.offering);

  const licences = data.records.filter((r: any) => r.type === 'SERVICE' && r.offering);
  const open = (data.offerings as { id: string; name: string }[]).filter(
    ({ id }) => !licences.some((r: any) => r.offering.id === id && !r.expiringSoon && KEEPS_ITS_LICENCE.includes(r.status)),
  );

  const contactDone = data.emailVerified;
  const steps: { label: string; hint: string; icon: LucideIcon; iconClass: string; tone: 'done' | 'required' | 'neutral' }[] = [
    {
      label: 'Email verification',
      hint: contactDone
        ? 'Email confirmed.'
        : 'Confirm your email so clients can reach you.',
      icon: Mail,
      iconClass: contactDone ? 'bg-success-50 text-success-600' : 'bg-warning-50 text-warning-600',
      tone: contactDone ? 'done' : 'required',
    },
    {
      label: 'Identity verification',
      hint: identity?.status === 'VERIFIED' ? 'Documents approved.' : 'Required before you can be verified.',
      icon: ShieldCheck,
      iconClass:
        identity?.status === 'VERIFIED'
          ? 'bg-success-50 text-success-600'
          : 'bg-warning-50 text-warning-600',
      tone: identity?.status === 'VERIFIED' ? 'done' : 'required',
    },
    {
      label: 'Business verification',
      hint:
        business?.status === 'VERIFIED'
          ? 'Documents approved.'
          : 'Optional — adds a business badge to your listing.',
      icon: Building2,
      iconClass:
        business?.status === 'VERIFIED'
          ? 'bg-success-50 text-success-600'
          : 'bg-ink-100 text-ink-500',
      tone: business?.status === 'VERIFIED' ? 'done' : 'neutral',
    },
  ];

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader
        title={tr("Get verified")}
        description={tr("Clients see a Verified mark on your page after we check your documents.")}
      />

      <ProviderProfileNav className="mb-6" />

      <Panel title={tr("Your progress")} description={data.expiresAt ? `${tr("Valid until")} ${formats.date(data.expiresAt)}` : undefined} className="mb-6">
        <ol className="space-y-3">
          {steps.map((step) => (
            <li key={step.label}>
              <div className="flex items-center gap-3">
                {step.tone === 'done' ? (
                  <Check className="h-5 w-5 shrink-0 text-success-700" aria-hidden="true" />
                ) : (
                  <step.icon className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-semibold text-ink-900">
                    {tr(step.label)}
                    <span className="sr-only"> — {step.tone === 'done' ? 'done' : step.tone === 'required' ? 'required' : 'pending'}</span>
                  </p>
                  <p className="text-sm text-ink-600">{tr(step.hint)}</p>
                </div>
                <span
                  className={`badge ${
                    step.tone === 'done'
                      ? 'badge-success'
                      : step.tone === 'required'
                        ? 'badge-warning'
                        : 'badge-neutral'
                  }`}
                >
                  {step.tone === 'done' ? tr('Done') : step.tone === 'required' ? tr('Required') : tr('Set up')}
                </span>
              </div>
            </li>
          ))}
        </ol>
      </Panel>

      {!data.emailVerified ? (
        <div className="mb-4 rounded-lg border border-warning-200 bg-warning-50 p-4 text-sm text-warning-900">
          <p className="font-semibold">{tr('Verify your email address')}</p>
          <p className="mt-1 text-warning-800">
            {tr('Confirm the code sent to your inbox to complete email verification.')}
          </p>
          <a href="#contact-verification" className="btn-secondary btn-sm mt-3">
            {tr('Go to email verification')}
          </a>
        </div>
      ) : null}

      <div id="contact-verification" className="mb-6">
        <ContactVerificationPanel
          description="Confirm the email address on your account. A phone number is optional and does not need to be verified."
          savePhone={(phone) => providersApi.updateMe({ phone })}
          onChanged={refresh}
        />
      </div>

      <Panel
        title={tr("Identity verification")}
        description={tr("A government-issued ID links your account to a real person.")}
        className="mb-6"
      >
        {identity ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">
              {statusBadge(identity.status, tr)}
              {identity.expiringSoon && (
                <span className="badge badge-warning">{tr("Expiring soon")}</span>
              )}
            </div>
            {identity.decisionNote && <p className="prose-copy">{identity.decisionNote}</p>}
            {(identity.status === 'REJECTED' || identity.status === 'EXPIRED' || identity.expiringSoon) && (
              <div className="rounded-lg border border-ink-200 bg-ink-50/60 p-4">
                <p className="label mb-3">{tr("Resubmit your documents")}</p>
                <SubmitForm type="IDENTITY" docOptions={IDENTITY_DOC_OPTIONS} onSubmitted={refresh} />
              </div>
            )}
          </div>
        ) : (
          <SubmitForm type="IDENTITY" docOptions={IDENTITY_DOC_OPTIONS} onSubmitted={refresh} />
        )}
      </Panel>

      <Panel
        title={tr("Business verification")}
        description={tr("Optional — a verified business name shows an extra badge of trust.")}
        className="mb-6"
      >
        {business ? (
          <div className="flex flex-col gap-3">
            <div className="flex flex-wrap items-center gap-2">{statusBadge(business.status, tr)}</div>
            {business.decisionNote && <p className="prose-copy">{business.decisionNote}</p>}
            {(business.status === 'REJECTED' || business.status === 'EXPIRED') && (
              <div className="rounded-lg border border-ink-200 bg-ink-50/60 p-4">
                <p className="label mb-3">{tr("Resubmit your documents")}</p>
                <SubmitForm type="BUSINESS" docOptions={BUSINESS_DOC_OPTIONS} onSubmitted={refresh} />
              </div>
            )}
          </div>
        ) : (
          <SubmitForm type="BUSINESS" docOptions={BUSINESS_DOC_OPTIONS} onSubmitted={refresh} />
        )}
      </Panel>

      {(open.length > 0 || licences.length > 0) && (
        <Panel
          title={tr('Professional licence')}
          description={tr('Optional. Does your work have a licence, such as for animal doctors? Send it and we will check it. Only we see the paper, and clients find you without it too.')}
          className="mb-6"
        >
          {licences.length > 0 && (
            <ul className="mb-5 space-y-3">
              {licences.map((licence: any) => (
                <li key={licence.id}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-semibold text-ink-900">{tr(licence.offering.name)}</span>
                    {statusBadge(licence.status, tr)}
                  </div>
                  {licence.status === 'VERIFIED' && licence.expiresAt && (
                    <p className="text-sm text-ink-600">{tr('Valid until')} {formats.date(licence.expiresAt)}</p>
                  )}
                  {licence.decisionNote && <p className="prose-copy">{licence.decisionNote}</p>}
                </li>
              ))}
            </ul>
          )}
          {/* A new form after each licence, so nothing of the last one stays. */}
          {open.length > 0 && (
            <SubmitForm key={licences.length} type="SERVICE" docOptions={LICENCE_DOC_OPTIONS} services={open} onSubmitted={refresh} />
          )}
        </Panel>
      )}
    </main>
  );
}