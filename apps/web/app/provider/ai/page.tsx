'use client';

import { useState } from 'react';
import { aiApi } from '@/lib/api';
import { PageHeader, Panel } from '@/components/ui/page';
import { Sparkles, Wand2, MessageSquareText, FileText, BarChart3 } from 'lucide-react';

export default function ProviderAiToolsPage() {
  const [desc, setDesc] = useState<any>(null);
  const [tips, setTips] = useState<any>(null);
  const [reply, setReply] = useState<any>(null);
  const [quote, setQuote] = useState<any>(null);
  const [insights, setInsights] = useState<any>(null);
  const [loading, setLoading] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [replyInput, setReplyInput] = useState('');
  const [quoteInput, setQuoteInput] = useState({ requestTitle: '', requestDescription: '', serviceName: '' });

  async function run(name: string, fn: () => Promise<any>, set: (v:any)=>void) {
    setError(null); setLoading(name);
    try { set(await fn()); } catch (e: any) { setError(e?.message || 'AI request failed'); } finally { setLoading(null); }
  }

  return (
    <main className="page-workspace py-6 md:py-8">
      <PageHeader eyebrow="Provider" title="AI business tools" description="Generate drafts and insights from your real BII LocalFinder data. Review everything before publishing or sending." />
      {error && <div className="alert alert-error mb-6" role="alert"><span>{error}</span></div>}
      <div className="grid gap-4 lg:grid-cols-2">
        <Panel title="Service description generator">
          <p className="text-sm text-ink-600 mb-3">Creates a draft description you can copy and edit before saving to your profile/service.</p>
          <button className="btn btn-primary" disabled={!!loading} onClick={()=>run('desc',()=>aiApi.providerDescription({}), setDesc)}><Wand2 className="h-4 w-4 mr-2" />{loading==='desc'?'Generating…':'Generate description'}</button>
          {desc && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(desc, null, 2)}</pre>}
        </Panel>
        <Panel title="Profile improvement tips">
          <p className="text-sm text-ink-600 mb-3">Uses your actual profile completeness and suggests practical improvements.</p>
          <button className="btn btn-primary" disabled={!!loading} onClick={()=>run('tips',()=>aiApi.providerProfileTips(), setTips)}><Sparkles className="h-4 w-4 mr-2" />{loading==='tips'?'Analyzing…':'Analyze profile'}</button>
          {tips && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(tips, null, 2)}</pre>}
        </Panel>
        <Panel title="Customer reply assistant">
          <p className="text-sm text-ink-600 mb-3">Draft a polite response. Nothing is sent automatically.</p>
          <textarea className="input min-h-28 w-full" placeholder="Paste a customer message..." value={replyInput} onChange={e=>setReplyInput(e.target.value)} />
          <button className="btn btn-primary mt-3" disabled={!!loading || !replyInput.trim()} onClick={()=>run('reply',()=>aiApi.providerReplyDraft({message:replyInput}), setReply)}><MessageSquareText className="h-4 w-4 mr-2" />{loading==='reply'?'Drafting…':'Draft reply'}</button>
          {reply && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(reply, null, 2)}</pre>}
        </Panel>
        <Panel title="Quotation draft assistant">
          <p className="text-sm text-ink-600 mb-3">Creates a structured draft quotation. Review prices and terms before sending.</p>
          <input className="input w-full mb-2" placeholder="Request title" value={quoteInput.requestTitle} onChange={e=>setQuoteInput({...quoteInput, requestTitle:e.target.value})} />
          <input className="input w-full mb-2" placeholder="Service name" value={quoteInput.serviceName} onChange={e=>setQuoteInput({...quoteInput, serviceName:e.target.value})} />
          <textarea className="input min-h-24 w-full" placeholder="Request details" value={quoteInput.requestDescription} onChange={e=>setQuoteInput({...quoteInput, requestDescription:e.target.value})} />
          <button className="btn btn-primary mt-3" disabled={!!loading} onClick={()=>run('quote',()=>aiApi.providerQuoteDraft(quoteInput), setQuote)}><FileText className="h-4 w-4 mr-2" />{loading==='quote'?'Drafting…':'Draft quotation'}</button>
          {quote && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(quote, null, 2)}</pre>}
        </Panel>
        <Panel title="Business insights">
          <p className="text-sm text-ink-600 mb-3">Summarizes your real booking/request/review metrics. No invented numbers.</p>
          <button className="btn btn-primary" disabled={!!loading} onClick={()=>run('insights',()=>aiApi.providerBusinessInsights(), setInsights)}><BarChart3 className="h-4 w-4 mr-2" />{loading==='insights'?'Loading…':'Get insights'}</button>
          {insights && <pre className="mt-3 whitespace-pre-wrap rounded-lg bg-ink-50 p-3 text-xs text-ink-800">{JSON.stringify(insights, null, 2)}</pre>}
        </Panel>
      </div>
    </main>
  );
}
