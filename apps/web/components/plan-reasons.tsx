'use client';

import { useEffect, useState } from 'react';
import Link from '@/components/link';
import {
  BriefcaseBusiness, Building2, CalendarDays, Camera, FileDown, FileText, Handshake, LineChart, Search, Send, Tag, UserRound, Users, Video, Wallet, Wrench,
  type LucideIcon,
} from 'lucide-react';
import { getActiveWorkspaceId, getActiveWorkspaceRole, subscriptionsApi, type SubscriptionPlan } from '@/lib/api';
import { PLAN_TEXT, reasonsFor, type Reason } from '@/lib/plan-reasons';
import { useI18n } from '@/components/locale-provider';

const ICONS: Record<string, LucideIcon> = {
  search: Search,
  max_team_members: Users,
  branches: Building2,
  max_managed_providers: Handshake,
  jobs_passed_per_month: Send,
  team_calendar: CalendarDays,
  customers: UserRound,
  monthly_report: FileText,
  commissions: Wallet,
  branded_documents: BriefcaseBusiness,
  performance: LineChart,
  report_export: FileDown,
  saved_offers: Tag,
  max_active_services: Wrench,
  max_portfolio_images: Camera,
  max_portfolio_videos: Video,
};

/** Plans are stored in capitals ("STANDARD"). */
export function planName(name?: string) {
  return name ? name.charAt(0) + name.slice(1).toLowerCase() : 'Free';
}

export function usePlanText() {
  const { translateMessage: tr } = useI18n();
  return (key: string, values: Record<string, string | number | null> = {}) =>
    tr(PLAN_TEXT[key]).replace(/\{(\w+)\}/g, (whole, name: string) => String(values[name] ?? whole));
}

export function ReasonList({ reasons }: { reasons: Reason[] }) {
  const say = usePlanText();
  return (
    <ul className="space-y-3.5">
      {reasons.map((reason) => {
        const Icon = ICONS[reason.key];
        return (
          <li key={reason.key} className="flex gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-brand-50 text-brand-700">
              <Icon className="h-[1.125rem] w-[1.125rem]" aria-hidden="true" />
            </span>
            <span className="min-w-0">
              <span className="block text-md font-semibold text-ink-950">{say(reason.title)}</span>
              <span className="block text-sm text-ink-700">{say(reason.body, { count: reason.count })}</span>
            </span>
          </li>
        );
      })}
    </ul>
  );
}

/** On the home of an owner on the Free plan: three reasons for the next plan. Quiet when it cannot load. */
export function PlanNudge() {
  const { translateMessage: tr } = useI18n();
  const say = usePlanText();
  const [next, setNext] = useState<{ plan: SubscriptionPlan; reasons: Reason[] } | null>(null);
  const workspaceId = getActiveWorkspaceId();
  const owner = getActiveWorkspaceRole() === 'OWNER';

  useEffect(() => {
    if (!owner) return;
    let open = true;
    void (async () => {
      const { plan: current } = await subscriptionsApi.usage();
      if (Number(current.price) > 0) return;
      const plans = await subscriptionsApi.plans(current.workspaceType);
      const own = plans.find((plan) => plan.id === current.id);
      const plan = plans.filter((item) => Number(item.price) > 0).sort((a, b) => Number(a.price) - Number(b.price))[0];
      const reasons = own && plan ? reasonsFor(plan, own).slice(0, 3) : [];
      if (open && plan && reasons.length > 0) setNext({ plan, reasons });
    })().catch(() => undefined);
    return () => {
      open = false;
    };
  }, [owner, workspaceId]);

  if (!next || !workspaceId) return null;
  return (
    <section aria-labelledby="plan-nudge" className="surface-card p-5 sm:p-6">
      <h2 id="plan-nudge" className="section-title mb-4">{say('nudge', { plan: tr(planName(next.plan.name)) })}</h2>
      <ReasonList reasons={next.reasons} />
      <Link href={`/dashboard/${workspaceId}/billing`} className="btn-secondary mt-5">{tr('See the plans')}</Link>
    </section>
  );
}
