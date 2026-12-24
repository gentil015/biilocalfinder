'use client';

import { use, useCallback, useEffect, useState } from 'react';
import { MapPin, Phone, Plus } from 'lucide-react';
import { businessApi, type Branch } from '@/lib/business-api';
import { useI18n } from '@/components/locale-provider';
import { FeatureGate, LimitLine, useAction, useBusinessRules } from '@/components/business/use-business';
import { EmptyState, ErrorState, LoadingBlock, PageHeader } from '@/components/ui/page';
import { Sheet } from '@/components/ui/sheet';
import { useConfirm } from '@/components/ui/confirm-dialog';
import { FieldLabel } from '@/components/ui/field-label';

export default function BranchesPage({ params }: { params: Promise<{ workspaceId: string }> }) {
  const { workspaceId } = use(params);
  const { translateMessage: tr } = useI18n();
  const rules = useBusinessRules(workspaceId);
  return (
    <main className="page-narrow space-y-5 py-6 md:py-8">
      <PageHeader title="Branches" description="Every place you work from. Put staff and jobs in a branch, then see results for each one." />
      <FeatureGate workspaceId={workspaceId} rules={rules} feature="branches" about="Put staff and jobs in a branch, then see results for each one.">
        <LimitLine workspaceId={workspaceId} rules={rules} feature="branches" />
        <BranchList workspaceId={workspaceId} full={rules.full('branches')} onChanged={() => void rules.reload()} label={tr('Add a branch')} />
      </FeatureGate>
    </main>
  );
}

function BranchList({ workspaceId, full, onChanged, label }: { workspaceId: string; full: boolean; onChanged: () => void; label: string }) {
  const { translateMessage: tr } = useI18n();
  const { confirm, dialog } = useConfirm();
  const { busy, run, alert } = useAction();
  const [branches, setBranches] = useState<Branch[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [editing, setEditing] = useState<Branch | 'new' | null>(null);

  const load = useCallback(async () => {
    setFailed(false);
    try {
      setBranches(await businessApi.branches(workspaceId));
    } catch {
      setFailed(true);
    }
  }, [workspaceId]);
  useEffect(() => void load(), [load]);
  const changed = () => {
    void load();
    onChanged();
  };

  async function remove(branch: Branch) {
    const ok = await confirm({
      title: `${tr('Delete')} "${branch.name}"?`,
      body: tr('Its staff and jobs stay. They will just have no branch.'),
      confirmLabel: tr('Delete'),
      cancelLabel: tr('Cancel'),
      destructive: true,
    });
    if (ok && (await run(branch.id, () => businessApi.deleteBranch(workspaceId, branch.id)))) changed();
  }

  return (
    <>
      {alert}
      <button type="button" className="btn-primary" disabled={full} onClick={() => setEditing('new')}>
        <Plus className="h-4 w-4" aria-hidden="true" />
        {label}
      </button>
      {failed ? (
        <ErrorState title="We could not load your branches." onRetry={() => void load()} />
      ) : !branches ? (
        <LoadingBlock />
      ) : branches.length === 0 ? (
        <EmptyState title="No branches yet" body="Only one place? You do not need this. Add a branch when you open a second one." />
      ) : (
        <ul className="grid gap-4 sm:grid-cols-2">
          {branches.map((branch) => (
            <li key={branch.id} className="surface-card flex flex-col p-5">
              <h2 className="card-title wrap-anywhere">{branch.name}</h2>
              <div className="mt-2 flex-1 space-y-1 text-sm text-ink-700">
                {branch.address && <p className="flex gap-2"><MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />{branch.address}</p>}
                {branch.phone && <p className="flex gap-2"><Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" aria-hidden="true" />{branch.phone}</p>}
                <p className="tabular text-ink-600">{tr('Staff')}: {branch._count.members}, {tr('Jobs')}: {branch._count.bookings}</p>
              </div>
              <div className="mt-4 flex gap-2">
                <button type="button" className="btn-secondary btn-sm" onClick={() => setEditing(branch)}>{tr('Edit')}</button>
                <button type="button" className="btn-ghost btn-sm !text-danger-700" disabled={busy === branch.id} onClick={() => void remove(branch)}>{tr('Delete')}</button>
              </div>
            </li>
          ))}
        </ul>
      )}
      {editing && (
        <BranchSheet
          branch={editing === 'new' ? null : editing}
          workspaceId={workspaceId}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            changed();
          }}
        />
      )}
      {dialog}
    </>
  );
}

function BranchSheet({ branch, workspaceId, onClose, onSaved }: { branch: Branch | null; workspaceId: string; onClose: () => void; onSaved: () => void }) {
  const { translateMessage: tr } = useI18n();
  const { busy, run, alert } = useAction();
  const [name, setName] = useState(branch?.name ?? '');
  const [address, setAddress] = useState(branch?.address ?? '');
  const [phone, setPhone] = useState(branch?.phone ?? '');

  async function save(event: React.FormEvent) {
    event.preventDefault();
    const data = { name, address, phone };
    if (await run('save', () => (branch ? businessApi.updateBranch(workspaceId, branch.id, data) : businessApi.createBranch(workspaceId, data)))) onSaved();
  }
  return (
    <Sheet
      title={tr(branch ? 'Edit branch' : 'Add a branch')}
      onClose={onClose}
      footer={<button form="branch-form" className="btn-primary w-full" disabled={!!busy}>{tr(busy ? 'Saving…' : 'Save')}</button>}
    >
      <form id="branch-form" onSubmit={save} className="space-y-4">
        {alert}
        <div className="field">
          <FieldLabel htmlFor="branch-name" label={tr('Branch name')} required />
          <input id="branch-name" required maxLength={80} value={name} onChange={(e) => setName(e.target.value)} placeholder={tr('e.g. Remera')} />
        </div>
        <div className="field">
          <FieldLabel htmlFor="branch-address" label={tr('Address')} optional />
          <input id="branch-address" maxLength={200} value={address} onChange={(e) => setAddress(e.target.value)} />
        </div>
        <div className="field">
          <FieldLabel htmlFor="branch-phone" label={tr('Phone')} optional />
          <input id="branch-phone" type="tel" maxLength={30} value={phone} onChange={(e) => setPhone(e.target.value)} />
        </div>
        <p className="hint">{tr('The address and phone appear on receipts for jobs of this branch.')}</p>
      </form>
    </Sheet>
  );
}
