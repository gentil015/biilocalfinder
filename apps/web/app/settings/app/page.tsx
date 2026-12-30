'use client';

import { useEffect, useState } from 'react';
import { CheckCircle2, Download } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { PageHeader, Panel } from '@/components/ui/page';
import { Switch } from '@/components/ui/switch';
import { askToInstall, useInstallState } from '@/lib/install';
import { setLowData, useLowData } from '@/lib/low-data';

/** Open to everyone, also without an account. */
export default function AppSettingsPage() {
  const { translateMessage: tr } = useI18n();
  const install = useInstallState();
  const lowData = useLowData();
  // Known only in the browser.
  const [ready, setReady] = useState(false);
  useEffect(() => setReady(true), []);

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title={tr('App and data')} />
      <Panel title={tr('BII on your home screen')} description={tr('It opens like an app. It takes almost no space and updates by itself.')} className="mb-6">
        {!ready ? null : install === 'installed' ? (
          <p className="flex items-center gap-2 font-semibold text-ink-950">
            <CheckCircle2 className="h-5 w-5 shrink-0" aria-hidden="true" />
            {tr('You are using it from your home screen.')}
          </p>
        ) : install === 'no' ? (
          <p className="text-md text-ink-700">{tr('Open this page in Chrome on your phone, press ⋮ and choose “Add to Home screen”. Already added? Open BII from its icon.')}</p>
        ) : (
          <button type="button" onClick={askToInstall} className="btn-primary">
            <Download className="h-4 w-4" aria-hidden="true" />
            {tr('Put BII on my home screen')}
          </button>
        )}
      </Panel>
      <Panel
        title={tr('Use less data')}
        description={tr('Smaller photos, no background pictures, and pages load only when you open them. Good for small bundles and slow internet.')}
        className="mb-6"
      >
        <Switch checked={lowData} label={tr('Use less data')} onClick={() => void setLowData(!lowData)} />
      </Panel>
      <Panel
        title={tr('Without internet')}
        description={tr('When you are logged in, your next agreed jobs stay on this phone: the day, the place and the phone number. Open BII without internet to see them. They are removed when you log out.')}
      >
        <a href="/offline.html" className="btn-secondary">{tr('See what it looks like')}</a>
      </Panel>
    </main>
  );
}
