import type { PlanRule, WorkspaceType } from './api';

/** Plain names for what a plan allows. Keys come from the API (plan-rules.ts there). */
export const RULE_LABEL: Record<string, string> = {
  max_team_members: 'People in your team',
  max_managed_providers: 'Managed providers',
  jobs_passed_per_month: 'Jobs passed to providers each month',
  branches: 'Branches',
  saved_offers: 'Saved offers',
  team_calendar: 'Team calendar with double-booking warnings',
  customers: 'Customer list with private notes',
  monthly_report: 'Monthly report',
  commissions: 'Record of provider shares and what you keep',
  branded_documents: 'Your business name on top of PDF offers and receipts',
  performance: 'Results for each person',
  report_export: 'Download the report for Excel',
};

export function ruleLabel(key: string, type?: WorkspaceType): string {
  if (key === 'team_calendar' && type === 'INDIVIDUAL') return 'Calendar of your jobs';
  if (key === 'performance' && type === 'AGENCY') return 'Results for each managed provider';
  return RULE_LABEL[key] ?? key.replaceAll('_', ' ');
}

/** The cheapest plan that allows this, to say what would unlock it. */
export function unlockedBy<T extends { price: string | number; isActive?: boolean; rules?: PlanRule[] }>(plans: T[], key: string): T | undefined {
  return [...plans]
    .sort((a, b) => Number(a.price) - Number(b.price))
    .find((plan) => plan.rules?.some((rule) => rule.key === key && rule.allowed));
}
