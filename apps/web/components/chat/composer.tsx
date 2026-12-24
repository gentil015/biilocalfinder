'use client';

import { useEffect, useRef, useState } from 'react';
import { FileText, ImageIcon, MapPin, MessageSquareText, Mic, Pencil, Plus, Send, Sparkles, X } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { ChatSheet, SheetRow } from '@/components/chat/chat-sheet';
import { LocationSheet } from '@/components/chat/location-sheet';
import { VoiceRecorder, canRecordVoice } from '@/components/chat/voice';
import { MAX_FILES, messagePreview, type OutboxFile, type OutboxItem } from '@/lib/chat';

const IMAGE_TYPES = ['image/jpeg', 'image/png', 'image/webp'];
const VIDEO_TYPES = ['video/mp4', 'video/webm', 'video/quicktime'];

const CLIENT_PHRASES = [
  'Are you available today?',
  'How much will it cost?',
  'When will you arrive?',
  'Please share your location.',
  'Thank you!',
];
const PROVIDER_PHRASES = [
  'Hello! How can I help you?',
  'Please send a photo of the problem.',
  'Please share your location.',
  'I am on my way.',
  'I have arrived.',
  'The work is finished.',
];

export function quickPhrases(isProvider: boolean) {
  return isProvider ? PROVIDER_PHRASES : CLIENT_PHRASES;
}

export function Composer({
  body,
  onBody,
  isProvider,
  replyTo,
  editing,
  onCancelContext,
  onSend,
  onSaveEdit,
  onAssist,
}: {
  body: string;
  onBody: (value: string) => void;
  isProvider: boolean;
  replyTo: any | null;
  editing: any | null;
  onCancelContext: () => void;
  onSend: (message: Pick<OutboxItem, 'body' | 'location' | 'files'>) => void;
  onSaveEdit: (text: string) => void;
  onAssist: (mode: 'suggest-reply' | 'summary' | 'clarify') => void;
}) {
  const { translateMessage: tr } = useI18n();
  const [files, setFiles] = useState<OutboxFile[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [sheet, setSheet] = useState<'more' | 'phrases' | 'help' | 'location' | null>(null);
  const [recording, setRecording] = useState(false);
  const [voiceReady, setVoiceReady] = useState(false);
  const mediaInput = useRef<HTMLInputElement>(null);
  const documentInput = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);

  // Decided after mounting: the server cannot know what the browser supports.
  useEffect(() => setVoiceReady(canRecordVoice()), []);
  useEffect(() => {
    if (replyTo || editing) textRef.current?.focus();
  }, [replyTo, editing]);
  useEffect(() => {
    const element = textRef.current;
    if (!element) return;
    element.style.height = 'auto';
    element.style.height = `${Math.min(element.scrollHeight + 2, 128)}px`;
  }, [body, recording]);

  function addFiles(list: FileList | null, allowed: string[]) {
    const chosen = Array.from(list ?? []);
    const usable = chosen.filter((file) => allowed.includes(file.type));
    const room = MAX_FILES - files.length;
    if (usable.length < chosen.length) setError('This kind of file cannot be sent. Use a photo, a video or a PDF.');
    else if (usable.length > room) setError('You can attach up to 5 files to a message.');
    else setError(null);
    setFiles((current) => [
      ...current,
      ...usable.slice(0, Math.max(0, room)).map((file) => ({ file, url: URL.createObjectURL(file) })),
    ]);
  }

  function submit() {
    const text = body.trim();
    if (editing) {
      if (text) onSaveEdit(text);
      return;
    }
    if (!text && files.length === 0) return;
    onSend({ body: text || undefined, ...(files.length ? { files } : {}) });
    setFiles([]);
    setError(null);
  }

  const context = editing ?? replyTo;
  const empty = !body.trim() && files.length === 0;
  const assist = (mode: 'suggest-reply' | 'summary' | 'clarify') => {
    setSheet(null);
    onAssist(mode);
  };

  return (
    <div className="mt-2 shrink-0 border-t border-ink-200 pt-3">
      {context && (
        <div className="mb-2 flex items-center gap-2 rounded-lg border-l-4 border-brand-600 bg-ink-50 py-1 pl-3">
          <p className="min-w-0 flex-1 text-sm">
            <span className="flex items-center gap-1 font-semibold text-brand-800">
              {editing && <Pencil className="h-3 w-3" aria-hidden="true" />}
              {tr(editing ? 'Change your message' : 'Replying to')}
            </span>
            <span className="line-clamp-1 text-ink-600">{messagePreview(context, tr)}</span>
          </p>
          <button type="button" onClick={onCancelContext} aria-label={tr('Cancel')} className="btn-ghost h-11 w-11 !px-0">
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      )}

      {files.length > 0 && (
        <ul className="mb-2 flex flex-wrap gap-2">
          {files.map(({ file, url }) => (
            <li key={url} className="relative h-16 w-16 overflow-hidden rounded-lg bg-ink-100 ring-1 ring-inset ring-ink-200">
              {file.type.startsWith('video/') ? (
                <video src={url} className="h-full w-full object-cover" muted preload="metadata" />
              ) : file.type === 'application/pdf' ? (
                <span className="flex h-full flex-col items-center justify-center gap-0.5 p-1 text-center text-xs text-ink-700">
                  <FileText className="h-5 w-5" aria-hidden="true" />
                  <span className="w-full truncate">{file.name}</span>
                </span>
              ) : (
                // eslint-disable-next-line @next/next/no-img-element
                <img src={url} alt="" className="h-full w-full object-cover" />
              )}
              <button
                type="button"
                onClick={() => {
                  URL.revokeObjectURL(url);
                  setFiles((current) => current.filter((item) => item.url !== url));
                }}
                aria-label={tr('Remove attachment')}
                className="absolute right-0.5 top-0.5 flex h-6 w-6 items-center justify-center rounded-full bg-home-night/70 text-white"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </li>
          ))}
        </ul>
      )}
      {error && (
        <p className="error-text mb-2" role="alert">
          {tr(error)}
        </p>
      )}

      {recording ? (
        <VoiceRecorder
          onCancel={() => setRecording(false)}
          onError={(message) => {
            setRecording(false);
            setError(message);
          }}
          onSend={(voice) => {
            setRecording(false);
            setError(null);
            onSend({ files: [voice] });
          }}
        />
      ) : (
        <form
          className="flex items-end gap-2"
          onSubmit={(event) => {
            event.preventDefault();
            submit();
          }}
        >
          {!editing && (
            <button
              type="button"
              onClick={() => setSheet('more')}
              className="btn-secondary h-11 w-11 shrink-0 !px-0"
              aria-label={tr('Send a photo, location or more')}
            >
              <Plus className="h-5 w-5" aria-hidden="true" />
            </button>
          )}
          <label htmlFor="message-body" className="sr-only">
            {tr('Message')}
          </label>
          <textarea
            ref={textRef}
            id="message-body"
            rows={1}
            maxLength={5000}
            placeholder={tr('Type a message…')}
            className="max-h-32 min-h-[2.75rem] flex-1 resize-none py-2.5"
            value={body}
            onChange={(event) => onBody(event.target.value)}
            onKeyDown={(event) => {
              if (event.key === 'Enter' && !event.shiftKey && !event.nativeEvent.isComposing) {
                event.preventDefault();
                submit();
              }
            }}
          />
          {empty && voiceReady && !editing ? (
            <button
              type="button"
              onClick={() => {
                setError(null);
                setRecording(true);
              }}
              className="btn-primary h-11 w-11 shrink-0 !px-0"
              aria-label={tr('Record a voice message')}
            >
              <Mic className="h-5 w-5" aria-hidden="true" />
            </button>
          ) : (
            <button
              type="submit"
              disabled={empty}
              className="btn-primary h-11 w-11 shrink-0 !px-0"
              aria-label={tr(editing ? 'Save changes' : 'Send message')}
            >
              <Send className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </form>
      )}

      <input
        ref={mediaInput}
        type="file"
        data-testid="chat-media"
        accept={[...IMAGE_TYPES, ...VIDEO_TYPES].join(',')}
        multiple
        hidden
        onChange={(event) => {
          addFiles(event.target.files, [...IMAGE_TYPES, ...VIDEO_TYPES]);
          event.target.value = '';
        }}
      />
      <input
        ref={documentInput}
        type="file"
        accept="application/pdf"
        hidden
        onChange={(event) => {
          addFiles(event.target.files, ['application/pdf']);
          event.target.value = '';
        }}
      />

      {sheet === 'more' && (
        <ChatSheet title={tr('Send')} onClose={() => setSheet(null)}>
          <SheetRow
            icon={<ImageIcon className="h-5 w-5" />}
            label={tr('Photo or video')}
            onClick={() => {
              setSheet(null);
              mediaInput.current?.click();
            }}
          />
          <SheetRow
            icon={<MapPin className="h-5 w-5" />}
            label={tr('Location')}
            hint={tr('Show where you are or where to come')}
            onClick={() => setSheet('location')}
          />
          <SheetRow
            icon={<FileText className="h-5 w-5" />}
            label={tr('Document (PDF)')}
            onClick={() => {
              setSheet(null);
              documentInput.current?.click();
            }}
          />
          <SheetRow
            icon={<MessageSquareText className="h-5 w-5" />}
            label={tr('Ready-made messages')}
            hint={tr('Choose one instead of typing')}
            onClick={() => setSheet('phrases')}
          />
          <SheetRow
            icon={<Sparkles className="h-5 w-5" />}
            label={tr('Help me write')}
            onClick={() => setSheet('help')}
          />
        </ChatSheet>
      )}
      {sheet === 'phrases' && (
        <ChatSheet title={tr('Ready-made messages')} onClose={() => setSheet(null)}>
          <p className="mb-2 text-sm text-ink-600">{tr('It goes into the box, so you can change it before sending.')}</p>
          {quickPhrases(isProvider).map((phrase) => (
            <button
              key={phrase}
              type="button"
              onClick={() => {
                onBody(tr(phrase));
                setSheet(null);
              }}
              className="block min-h-[3rem] w-full rounded-lg px-3 py-2 text-left text-sm font-semibold text-ink-900 hover:bg-ink-50"
            >
              {tr(phrase)}
            </button>
          ))}
        </ChatSheet>
      )}
      {sheet === 'help' && (
        <ChatSheet title={tr('Help me write')} onClose={() => setSheet(null)}>
          <SheetRow icon={<Sparkles className="h-5 w-5" />} label={tr('Suggest a reply')} onClick={() => assist('suggest-reply')} />
          <SheetRow icon={<FileText className="h-5 w-5" />} label={tr('Summarize chat')} onClick={() => assist('summary')} />
          <SheetRow
            icon={<MessageSquareText className="h-5 w-5" />}
            label={tr('What to ask next')}
            onClick={() => assist('clarify')}
          />
        </ChatSheet>
      )}
      {sheet === 'location' && (
        <LocationSheet
          onClose={() => setSheet(null)}
          onSend={(location) => {
            setSheet(null);
            onSend({ location });
          }}
        />
      )}
    </div>
  );
}
