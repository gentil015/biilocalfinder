'use client';

import Link from '@/components/link';
import { useState } from 'react';
import { Bell, Bookmark, Bot, ChevronDown, ChevronRight, Coins, Download, Flag, UserCheck, HelpCircle, Languages, LayoutDashboard, LogOut, MailCheck, MapPin, ShieldCheck, Smartphone, Sparkles, Store, Trash2, type LucideIcon } from 'lucide-react';
import { useAuth, useSession } from '@/components/auth-provider';
import { ConnectedAccounts } from '@/components/connected-accounts';
import { useI18n } from '@/components/locale-provider';
import { LoadingBlock } from '@/components/ui/page';
import { usersApi } from '@/lib/api';
import { localeMeta } from '@/lib/locales';

const CURRENCIES = ['RWF', 'USD', 'EUR', 'GBP', 'KES', 'UGX', 'TZS', 'NGN', 'GHS', 'ZAR', 'CAD', 'AUD', 'JPY', 'INR', 'BIF', 'CDF'];

function Row({ href, label, value, icon: Icon }: { href: string; label: string; value?: string; icon: LucideIcon }) {
  return (
    <li>
      <Link href={href} className="flex min-h-14 items-center gap-3.5 px-4 py-2 hover:bg-ink-50">
        <Icon className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
        <span className="min-w-0 flex-1 text-md font-semibold text-ink-900">{label}</span>
        {value && <span className="text-sm text-ink-600">{value}</span>}
        <ChevronRight className="h-4 w-4 shrink-0 text-ink-400" aria-hidden="true" />
      </Link>
    </li>
  );
}

export default function AccountPage() {
  const { t, translateMessage: tr } = useI18n();
  const { user, loading, logout, refresh } = useAuth();
  const [currencyError, setCurrencyError] = useState(false);
  const { isProvider, isAdmin } = useSession();
  const [exporting, setExporting] = useState(false);
  const [exportError, setExportError] = useState<string | null>(null);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [deletePassword, setDeletePassword] = useState('');
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState<string | null>(null);

  async function downloadExport() {
    setExporting(true);
    setExportError(null);
    try {
      const data = await usersApi.exportMe();
      const url = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      const link = document.createElement('a');
      link.href = url;
      link.download = 'bii-account-export.json';
      link.click();
      // Safari needs the URL to survive the click before it is revoked.
      window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setExportError('We couldn’t prepare your export. Check your connection and try again.');
    } finally {
      setExporting(false);
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError(null);
    try {
      await usersApi.deleteMe(deletePassword);
      await logout();
    } catch (err) {
      setDeleteError(err instanceof Error ? err.message : 'Could not delete the account');
      setDeleting(false);
    }
  }

  if (loading) {
    return (
      <main className="page-narrow py-6 md:py-10">
        <h1 className="sr-only">{t('account.eyebrow')}</h1>
        <LoadingBlock label={t('account.loading')} />
      </main>
    );
  }

  // The header hides the account link until /users/me resolves, so reaching
  // this state means the session went away (expired/cleared). Send them to
  // login rather than rendering an empty shell.
  if (!user) {
    return (
      <main className="page-narrow py-16">
        <div className="empty-state">
          <h1 className="text-sm font-semibold text-ink-900">{t('account.signedOut')}</h1>
          <p className="mt-1.5 text-sm text-ink-600">{t('account.signedOutBody')}</p>
          <Link href="/login" className="btn-primary btn-sm mt-5">
            {t('account.logIn')}
          </Link>
        </div>
      </main>
    );
  }

  const initials = `${user.firstName?.[0] ?? '?'}${user.lastName?.[0] ?? ''}`.toUpperCase();
  const language = localeMeta(user.locale ?? 'en').nativeName;

  const profileHref = isProvider ? '/provider/profile' : '/account/profile';

  return (
    <main className="page-narrow space-y-6 py-6 md:py-8">
      <h1 className="page-title">{tr('Account')}</h1>
      <Link href={profileHref} className="surface-card-interactive flex items-center gap-4 p-4">
        <span className="flex h-14 w-14 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-brand-100 font-display text-h2 text-brand-800">
          {user.avatarUrl ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={user.avatarUrl} alt="" className="h-full w-full object-cover" />
          ) : (
            initials
          )}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold text-ink-950">{user.firstName} {user.lastName}</span>
          <span className="block truncate text-sm text-ink-600">{user.email}</span>
        </span>
        <span className="text-sm font-semibold text-brand-700">{tr('Edit')}</span>
      </Link>

      {user.email && !user.emailVerified && !isAdmin && (
        <Link href="/account/verification" className="alert alert-warning items-center">
          <MailCheck className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span className="flex-1 font-semibold">{tr('Confirm your email so you do not miss replies.')}</span>
          <ChevronRight className="h-4 w-4 shrink-0" aria-hidden="true" />
        </Link>
      )}

      <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
        {isAdmin ? (
          <Row href="/admin" label={tr('Admin')} icon={ShieldCheck} />
        ) : isProvider ? (
          <Row href="/provider/dashboard" label={tr('My business')} icon={LayoutDashboard} />
        ) : (
          <>
            <Row href="/saved" label={tr('People you follow')} icon={UserCheck} />
            <Row href="/account/addresses" label={tr('Saved addresses')} icon={MapPin} />
            <Row href="/saved-searches" label={tr('Search alerts')} icon={Bookmark} />
            <Row href="/become-a-provider" label={tr('Offer your services')} icon={Store} />
          </>
        )}
        <Row href="/account/reports" label={tr('Problems I reported')} icon={Flag} />
        <Row href="/assistant" label={tr('Help')} icon={HelpCircle} />
      </ul>

      <section>
        <h2 className="card-title mb-2.5">{tr('Settings')}</h2>
        <ul className="surface-card divide-y divide-ink-200 overflow-hidden">
          <Row href="/settings/languages" label={tr('Language')} value={language} icon={Languages} />
          <Row href="/settings/notifications" label={tr('Notifications')} icon={Bell} />
          <Row href="/settings/app" label={tr('App and data')} icon={Smartphone} />
          <Row href="/settings/personalization" label={tr('Recommendations')} icon={Sparkles} />
          {!isAdmin && <Row href="/account/assistants" label={tr('Connected AI assistants')} icon={Bot} />}
          <li className="flex min-h-14 flex-wrap items-center gap-x-3.5 gap-y-2 px-4 py-3">
            <Coins className="h-5 w-5 shrink-0 text-ink-500" aria-hidden="true" />
            <label htmlFor="displayCurrency" className="flex-1 whitespace-nowrap text-md font-semibold text-ink-900">
              {tr('Show prices in')}
            </label>
            <select
              id="displayCurrency"
              defaultValue={user.displayCurrency ?? ''}
              className="ml-8 sm:!w-auto"
              onChange={async (event) => {
                setCurrencyError(false);
                try {
                  await usersApi.updateMe({ displayCurrency: event.target.value || null });
                  await refresh();
                } catch {
                  setCurrencyError(true);
                }
              }}
            >
              <option value="">{tr('My country’s currency')}</option>
              {CURRENCIES.map((code) => <option key={code} value={code}>{code}</option>)}
            </select>
          </li>
        </ul>
        {currencyError && <p className="error-text mt-2" role="alert">{tr('Could not save. Try again.')}</p>}
      </section>

      <ConnectedAccounts />

      <button type="button" onClick={() => void logout()} className="btn-secondary min-h-12 w-full">
        <LogOut className="h-4 w-4" aria-hidden="true" />
        {t('account.logOut')}
      </button>

      <details className="surface-card overflow-hidden">
        <summary className="flex min-h-14 cursor-pointer list-none items-center justify-between px-4 text-md font-semibold text-ink-900 [&::-webkit-details-marker]:hidden">
          {tr('Privacy and data')}
          <ChevronDown className="h-5 w-5 text-ink-500" aria-hidden="true" />
        </summary>
        <div className="flex flex-col gap-3 border-t border-ink-200 p-4 sm:flex-row">
          <button type="button" onClick={() => void downloadExport()} disabled={exporting} className="btn-secondary">
            <Download className="h-4 w-4" aria-hidden="true" />
            {tr(exporting ? 'Preparing…' : 'Download my data')}
          </button>
          <button type="button" onClick={() => setDeleteOpen(true)} className="btn-secondary text-danger-700">
            <Trash2 className="h-4 w-4" aria-hidden="true" />
            {tr('Delete account')}
          </button>
        </div>
        {exportError && <p className="error-text px-4 pb-4" role="alert">{tr(exportError)}</p>}
        {deleteOpen && (
          <div className="border-t border-danger-200 bg-danger-50/40 p-5 sm:p-6">
            <label htmlFor="delete-password" className="text-sm font-semibold text-ink-900">
              {tr('Type your password to delete your account')}
            </label>
            <p className="mt-1 text-sm text-ink-600">{tr('This cannot be undone.')}</p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                id="delete-password"
                type="password"
                autoComplete="current-password"
                value={deletePassword}
                onChange={(e) => setDeletePassword(e.target.value)}
                className="min-w-0 flex-1"
              />
              <button
                type="button"
                disabled={deleting || !deletePassword}
                onClick={() => void confirmDelete()}
                className="btn-danger"
              >
                {tr(deleting ? 'Deleting…' : 'Delete permanently')}
              </button>
              <button
                type="button"
                disabled={deleting}
                onClick={() => {
                  setDeleteOpen(false);
                  setDeletePassword('');
                  setDeleteError(null);
                }}
                className="btn-secondary"
              >
                {tr('Cancel')}
              </button>
            </div>
            {deleteError && (
              <p className="mt-2 text-sm font-medium text-danger-700" role="alert">
                {tr(deleteError)}
              </p>
            )}
          </div>
        )}
      </details>
    </main>
  );
}
