'use client';

import { AlertCircle, Check, CheckCheck, Clock3, FileText, MapPin, Navigation } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { VoicePlayer } from '@/components/chat/voice';
import { directionsUrl, messagePreview } from '@/lib/chat';

type Status = 'sending' | 'waiting' | 'failed' | 'sent' | 'read';

const TILE = 256;
const ZOOM = 16;

/** A small still map made of the same tiles as the site's other maps. */
function MapPreview({ latitude, longitude }: { latitude: number; longitude: number }) {
  const { translateMessage: tr } = useI18n();
  const width = 260;
  const height = 120;
  const scale = 2 ** ZOOM * TILE;
  const x = ((longitude + 180) / 360) * scale;
  const sin = Math.sin((latitude * Math.PI) / 180);
  const y = (0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * scale;
  const left = x - width / 2;
  const top = y - height / 2;
  const tiles = [];
  for (let tx = Math.floor(left / TILE); tx * TILE < left + width; tx += 1) {
    for (let ty = Math.floor(top / TILE); ty * TILE < top + height; ty += 1) tiles.push({ tx, ty });
  }
  return (
    <span className="relative block overflow-hidden rounded-lg bg-ink-200" style={{ width, height, maxWidth: '100%' }} aria-hidden="true">
      {tiles.map(({ tx, ty }) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={`${tx}-${ty}`}
          src={`https://tile.openstreetmap.org/${ZOOM}/${tx}/${ty}.png`}
          alt=""
          loading="lazy"
          className="absolute max-w-none"
          style={{ left: tx * TILE - left, top: ty * TILE - top, width: TILE, height: TILE }}
        />
      ))}
      <MapPin
        className="absolute h-9 w-9 fill-danger-500 text-white drop-shadow"
        style={{ left: width / 2 - 18, top: height / 2 - 34 }}
      />
      <span className="absolute bottom-0 right-0 bg-white/80 px-1 text-xs text-black">{tr('© OpenStreetMap')}</span>
    </span>
  );
}

function Attachment({ attachment, mine }: { attachment: any; mine: boolean }) {
  const { translateMessage: tr } = useI18n();
  const mime = attachment.mimeType ?? '';
  if (mime.startsWith('audio/')) {
    return <VoicePlayer src={attachment.url} durationMs={attachment.durationMs} mine={mine} />;
  }
  if (mime.startsWith('video/')) {
    return (
      <video
        src={attachment.url}
        controls
        preload="metadata"
        className="max-h-72 w-full rounded-lg bg-home-night object-contain"
      />
    );
  }
  if (mime === 'application/pdf') {
    return (
      <a
        href={attachment.url}
        target="_blank"
        rel="noreferrer"
        className="flex min-h-[2.75rem] items-center gap-2 px-2 py-1 font-semibold underline underline-offset-2"
      >
        <FileText className="h-5 w-5 shrink-0" aria-hidden="true" />
        <span className="wrap-anywhere">{attachment.fileName || tr('Document')}</span>
      </a>
    );
  }
  return (
    <a href={attachment.url} target="_blank" rel="noreferrer" className="block">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={attachment.url}
        alt={tr('Photo')}
        loading="lazy"
        decoding="async"
        className="max-h-72 w-full rounded-lg object-cover"
      />
    </a>
  );
}

const TICKS = {
  sending: { icon: Clock3, label: 'Sending' },
  waiting: { icon: Clock3, label: 'Waiting for internet' },
  failed: { icon: AlertCircle, label: 'Not sent' },
  sent: { icon: Check, label: 'Sent' },
  read: { icon: CheckCheck, label: 'Read' },
} as const;

export function MessageBubble({
  message,
  mine,
  status,
  translation,
  onOpenReply,
}: {
  message: any;
  mine: boolean;
  status?: Status;
  translation?: string;
  onOpenReply?: (id: string) => void;
}) {
  const { translateMessage: tr, formats } = useI18n();
  const files = message.attachments ?? [];
  const located = message.latitude != null && message.longitude != null;
  const media = files.length > 0 || located;
  const time = formats.date(message.createdAt, { hour: '2-digit', minute: '2-digit' });
  const Tick = status ? TICKS[status].icon : null;

  return (
    <div
      className={`wrap-anywhere max-w-full overflow-hidden rounded-lg text-sm ${media ? 'p-1.5' : 'px-3.5 py-2'} ${
        message.deletedAt
          ? 'border border-dashed border-ink-300 text-ink-600'
          : mine
            ? 'rounded-br-md bg-brand-600 text-white dark:text-home-night'
            : 'rounded-bl-md bg-ink-100 text-ink-900'
      }`}
    >
      {message.replyTo && (
        <button
          type="button"
          onClick={() => onOpenReply?.(message.replyTo.id)}
          className={`mb-1.5 block w-full rounded-lg border-l-4 border-current px-2.5 py-1.5 text-left text-sm ${mine ? 'bg-white/15' : 'bg-surface'}`}
        >
          <span className="line-clamp-2">{messagePreview(message.replyTo, tr)}</span>
        </button>
      )}

      {message.deletedAt ? (
        <p className="italic">{tr('Message deleted')}</p>
      ) : located ? (
        <a
          href={directionsUrl(message.latitude, message.longitude)}
          target="_blank"
          rel="noreferrer"
          className="block"
        >
          <MapPreview latitude={message.latitude} longitude={message.longitude} />
          <span className="block px-2 pt-2 font-semibold">{message.locationLabel || tr('Location')}</span>
          <span className="flex min-h-[2.75rem] items-center gap-1.5 px-2 font-semibold underline underline-offset-2">
            <Navigation className="h-4 w-4" aria-hidden="true" />
            {tr('Show me the way')}
          </span>
        </a>
      ) : (
        <>
          {files.length > 0 && (
            <div className={`flex flex-col gap-1.5 ${message.body?.trim() ? 'mb-1.5' : ''}`}>
              {files.map((file: any, index: number) => (
                <Attachment key={file.id ?? index} attachment={file} mine={mine} />
              ))}
            </div>
          )}
          {message.body?.trim() && (
            <p className={`whitespace-pre-line ${media ? 'px-2' : ''}`}>{message.body}</p>
          )}
        </>
      )}

      {translation && (
        <div className={`mt-1.5 border-t pt-1.5 ${mine ? 'border-white/25' : 'border-ink-300'} ${media ? 'px-2' : ''}`}>
          <span className="mb-0.5 block text-xs font-semibold opacity-80">{tr('Translation')}</span>
          {translation}
        </div>
      )}

      <p className={`mt-0.5 flex items-center justify-end gap-1 text-xs opacity-80 ${media ? 'px-2 pb-0.5' : ''}`}>
        {message.editedAt && !message.deletedAt && <span>{tr('Edited')}</span>}
        <time dateTime={message.createdAt}>{time}</time>
        {Tick && status && !message.deletedAt && (
          <>
            <Tick className="h-3.5 w-3.5" aria-hidden="true" />
            <span className={status === 'waiting' || status === 'failed' ? '' : 'sr-only'}>{tr(TICKS[status].label)}</span>
          </>
        )}
      </p>
    </div>
  );
}

export function Reactions({ reactions, userId }: { reactions?: { userId: string; emoji: string }[]; userId?: string }) {
  if (!reactions?.length) return null;
  const counts = new Map<string, { total: number; mine: boolean }>();
  for (const { emoji, userId: who } of reactions) {
    const entry = counts.get(emoji) ?? { total: 0, mine: false };
    counts.set(emoji, { total: entry.total + 1, mine: entry.mine || who === userId });
  }
  return (
    <span className="-mt-1.5 flex gap-1 px-2">
      {[...counts].map(([emoji, { total, mine }]) => (
        <span
          key={emoji}
          className={`rounded-full border bg-surface px-1.5 py-0.5 text-sm shadow-xs ${mine ? 'border-brand-400' : 'border-ink-200'}`}
        >
          {emoji}
          {total > 1 ? ` ${total}` : ''}
        </span>
      ))}
    </span>
  );
}
