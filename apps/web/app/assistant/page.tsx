'use client';

import { CustomerAssistWidget } from '@/components/customer-assist/customer-assist-widget';

export default function AssistantPage() {
  return (
    <main className="page-shell py-8 md:py-12">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">BII Assistant</p>
        <h1 className="mt-2 font-display text-3xl font-extrabold tracking-tight text-ink-950">AI Assistant</h1>
        <p className="mt-2 text-sm text-ink-600">
          Ask for help finding services, posting a request, understanding bookings, or managing your account.
        </p>
        <div className="mt-6 rounded-[28px] border border-ink-200 bg-surface p-4 shadow-xs">
          <p className="text-sm text-ink-600">
            Start a conversation using the assistant button in the corner. It uses real BII LocalFinder data and asks for confirmation before account-changing actions.
          </p>
        </div>
      </div>
      <CustomerAssistWidget defaultOpen />
    </main>
  );
}
