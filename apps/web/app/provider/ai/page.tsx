'use client';

import { useId, useState, type ReactNode } from 'react';
import { Check, Copy, Loader2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { PageHeader } from '@/components/ui/page';
import { ApiError, aiApi } from '@/lib/api';

type ToolId = 'reply' | 'desc' | 'quote' | 'tips' | 'insights';

const TOOLS: { id: ToolId; label: string; help: string; button: string }[] = [
  { id: 'reply', label: 'Reply to a client', help: 'Paste what the client wrote. You get a polite reply to check and send yourself.', button: 'Write a reply' },
  { id: 'desc', label: 'Describe my business', help: 'Uses the services on your profile to write a short description.', button: 'Write a description' },
  { id: 'quote', label: 'Plan an offer', help: 'Turns a job into a list of work, materials and time. Check every price yourself.', button: 'Plan the offer' },
  { id: 'tips', label: 'Improve my profile', help: 'Looks at what is missing on your profile and says what to do first.', button: 'Check my profile' },
  { id: 'insights', label: 'Understand my numbers', help: 'Explains your own requests, bookings and reviews.', button: 'Explain my numbers' },
];

/** Drafts and advice. Every answer is text to read and copy; nothing is sent. */
export default function WritingHelpPage() {
  const { translateMessage: tr, locale } = useI18n();
  const [tool, setTool] = useState<ToolId>('reply');
  const [results, setResults] = useState<Partial<Record<ToolId, any>>>({});
  const [loading, setLoading] = useState<ToolId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [message, setMessage] = useState('');
  const [notes, setNotes] = useState('');
  const [job, setJob] = useState({ requestTitle: '', requestDescription: '', serviceName: '' });
  const fieldId = useId();
  const active = TOOLS.find((item) => item.id === tool)!;

  async function run() {
    const id = tool;
    setError(null);
    setLoading(id);
    try {
      const result = await {
        reply: () => aiApi.providerReplyDraft({ message, language: locale }),
        desc: () => aiApi.providerDescription({ notes: notes || undefined, language: locale }),
        quote: () => aiApi.providerQuoteDraft({ ...job, language: locale }),
        tips: () => aiApi.providerProfileTips(),
        insights: () => aiApi.providerBusinessInsights(),
      }[id]();
      setResults((current) => ({ ...current, [id]: result }));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : 'We could not write this. Try again.');
    } finally {
      setLoading(null);
    }
  }

  const ready = tool === 'reply' ? !!message.trim() : tool === 'quote' ? !!(job.requestTitle.trim() || job.requestDescription.trim()) : true;
  const result = results[tool];

  return (
    <main className="page-narrow py-6 md:py-10">
      <PageHeader title="Writing help" description="Drafts written by AI from your profile. Read and correct them before you use them." />

      <div className="tabs" role="group" aria-label={tr('What do you need?')}>
        {TOOLS.map((item) => (
          <button
            key={item.id}
            type="button"
            aria-pressed={tool === item.id}
            onClick={() => {
              setTool(item.id);
              setError(null);
            }}
            className="tab"
          >
            {tr(item.label)}
          </button>
        ))}
      </div>

      <form
        className="mt-6 space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          void run();
        }}
      >
        <p className="body-text">{tr(active.help)}</p>
        {tool === 'reply' && (
          <div className="field">
            <label className="label" htmlFor={`${fieldId}-message`}>{tr('What the client wrote')}</label>
            <textarea id={`${fieldId}-message`} rows={4} value={message} onChange={(event) => setMessage(event.target.value)} />
          </div>
        )}
        {tool === 'desc' && (
          <div className="field">
            <label className="label" htmlFor={`${fieldId}-notes`}>
              {tr('Anything to mention')} <span className="font-normal text-ink-600">{tr('(optional)')}</span>
            </label>
            <textarea id={`${fieldId}-notes`} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} />
          </div>
        )}
        {tool === 'quote' && (
          <>
            <div className="grid gap-4 sm:grid-cols-2">
              <div className="field">
                <label className="label" htmlFor={`${fieldId}-title`}>{tr('Job')}</label>
                <input id={`${fieldId}-title`} value={job.requestTitle} onChange={(event) => setJob({ ...job, requestTitle: event.target.value })} />
              </div>
              <div className="field">
                <label className="label" htmlFor={`${fieldId}-service`}>
                  {tr('Service')} <span className="font-normal text-ink-600">{tr('(optional)')}</span>
                </label>
                <input id={`${fieldId}-service`} value={job.serviceName} onChange={(event) => setJob({ ...job, serviceName: event.target.value })} />
              </div>
            </div>
            <div className="field">
              <label className="label" htmlFor={`${fieldId}-details`}>{tr('What the client needs')}</label>
              <textarea id={`${fieldId}-details`} rows={4} value={job.requestDescription} onChange={(event) => setJob({ ...job, requestDescription: event.target.value })} />
            </div>
          </>
        )}
        {error && <p className="alert alert-error" role="alert">{tr(error)}</p>}
        <button type="submit" className="btn-primary" disabled={!!loading || !ready} aria-busy={loading === tool}>
          {loading === tool && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
          {tr(loading === tool ? 'Writing…' : active.button)}
        </button>
      </form>

      <div aria-live="polite">{result && <Result key={tool} tool={tool} data={result} />}</div>
    </main>
  );
}

function asList(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string' && !!item.trim()) : [];
}

function Result({ tool, data }: { tool: ToolId; data: any }) {
  const { translateMessage: tr } = useI18n();

  // When the model did not follow the format, its plain text is still useful.
  if (typeof data.raw === 'string') return <Draft text={data.raw} />;

  if (tool === 'reply') return <Draft text={data.reply ?? ''} />;
  if (tool === 'desc') {
    return <Draft title={data.title} text={[data.description, ...asList(data.highlights).map((item) => `• ${item}`)].filter(Boolean).join('\n')} />;
  }
  if (tool === 'quote') {
    const parts: [string, string[]][] = [
      [tr('Work'), asList(data.scope)],
      [tr('Materials'), asList(data.materials)],
      [tr('Labour'), asList(data.labor)],
    ];
    const text = [
      ...parts.filter(([, items]) => items.length).map(([label, items]) => `${label}\n${items.map((item) => `• ${item}`).join('\n')}`),
      data.estimatedDuration && `${tr('Time needed')}: ${data.estimatedDuration}`,
      data.notes,
    ]
      .filter(Boolean)
      .join('\n\n');
    return <Draft title={data.title} text={text} />;
  }

  const items: { title: string; detail?: string }[] =
    tool === 'tips'
      ? (data.tips ?? []).map((tip: any) => ({ title: tip.action || tip.title, detail: tip.reason }))
      : [...(data.insights ?? []), ...asList(data.nextActions).map((title) => ({ title }))];
  return (
    <Box>
      {data.summary && <p className="text-ink-900">{data.summary}</p>}
      {items.length > 0 ? (
        <ol className="divide-y divide-ink-200">
          {items.map((item, index) => (
            <li key={index} className="py-3.5">
              <p className="font-semibold text-ink-950">{item.title}</p>
              {item.detail && <p className="mt-0.5 text-md text-ink-700">{item.detail}</p>}
            </li>
          ))}
        </ol>
      ) : (
        !data.summary && <p className="text-ink-700">{tr('There is nothing to suggest right now.')}</p>
      )}
    </Box>
  );
}

function Box({ children, action }: { children: ReactNode; action?: ReactNode }) {
  const { translateMessage: tr } = useI18n();
  return (
    <section className="surface-card mt-8 p-5" aria-label={tr('Draft')}>
      {children}
      {action}
    </section>
  );
}

function Draft({ title, text }: { title?: string; text: string }) {
  const { translateMessage: tr } = useI18n();
  const [copied, setCopied] = useState<'done' | 'failed' | null>(null);
  if (!text) return <Box><p className="text-ink-700">{tr('No draft came back. Add more detail and try again.')}</p></Box>;
  return (
    <Box
      action={
        <button
          type="button"
          className="btn-secondary mt-5"
          onClick={() =>
            navigator.clipboard.writeText(title ? `${title}\n${text}` : text).then(
              () => setCopied('done'),
              () => setCopied('failed'),
            )
          }
        >
          {copied === 'done' ? <Check className="h-4 w-4" aria-hidden="true" /> : <Copy className="h-4 w-4" aria-hidden="true" />}
          {tr(copied === 'done' ? 'Copied' : copied === 'failed' ? 'Select the text to copy it' : 'Copy text')}
        </button>
      }
    >
      {title && <h2 className="card-title mb-2">{title}</h2>}
      <p className="wrap-anywhere max-w-prose whitespace-pre-line text-ink-900">{text}</p>
    </Box>
  );
}
