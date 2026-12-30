'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Check, Pause, Play, Send, Trash2 } from 'lucide-react';
import { useI18n } from '@/components/locale-provider';
import { clock, type OutboxFile } from '@/lib/chat';

const MAX_VOICE_MS = 3 * 60_000;
// MP4 first: every phone can play it. WebM is what older Chrome and Firefox offer.
const FORMATS = ['audio/mp4;codecs=mp4a.40.2', 'audio/mp4', 'audio/webm;codecs=opus', 'audio/webm'];

export function canRecordVoice(): boolean {
  return (
    typeof window !== 'undefined' &&
    typeof MediaRecorder !== 'undefined' &&
    !!navigator.mediaDevices?.getUserMedia &&
    FORMATS.some((format) => MediaRecorder.isTypeSupported(format))
  );
}

/** Replaces the text box while recording. Starts as soon as it appears. */
export function VoiceRecorder({
  onSend,
  onCancel,
  onError,
  maxMs = MAX_VOICE_MS,
  sendLabel = 'Send voice message',
}: {
  onSend: (voice: OutboxFile) => void;
  onCancel: () => void;
  onError: (message: string) => void;
  maxMs?: number;
  sendLabel?: string;
}) {
  const { translateMessage: tr } = useI18n();
  const [elapsed, setElapsed] = useState(0);
  const [ready, setReady] = useState(false);
  const recorder = useRef<MediaRecorder | null>(null);
  const startedAt = useRef(0);
  const keep = useRef(false);
  const callbacks = useRef({ onSend, onCancel, onError });
  callbacks.current = { onSend, onCancel, onError };

  const finish = useCallback((send: boolean) => {
    keep.current = send;
    if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
    else if (!send) callbacks.current.onCancel();
  }, []);

  useEffect(() => {
    let stream: MediaStream | null = null;
    let closed = false;
    let timer: ReturnType<typeof setInterval> | undefined;
    const release = () => stream?.getTracks().forEach((track) => track.stop());

    navigator.mediaDevices
      .getUserMedia({ audio: true })
      .then((granted) => {
        stream = granted;
        if (closed) return release();
        const type = FORMATS.find((format) => MediaRecorder.isTypeSupported(format))!;
        const active = new MediaRecorder(granted, { mimeType: type, audioBitsPerSecond: 32_000 });
        const chunks: Blob[] = [];
        active.ondataavailable = (event) => {
          if (event.data.size) chunks.push(event.data);
        };
        active.onstop = () => {
          clearInterval(timer);
          release();
          if (closed) return;
          const durationMs = Date.now() - startedAt.current;
          if (!keep.current) return callbacks.current.onCancel();
          if (durationMs < 700 || chunks.length === 0) {
            return callbacks.current.onError('That was too short. Record again and speak.');
          }
          const mime = type.split(';')[0];
          const file = new File(chunks, mime === 'audio/mp4' ? 'voice.m4a' : 'voice.webm', { type: mime });
          callbacks.current.onSend({ file, url: URL.createObjectURL(file), durationMs });
        };
        recorder.current = active;
        startedAt.current = Date.now();
        active.start();
        setReady(true);
        timer = setInterval(() => {
          const now = Date.now() - startedAt.current;
          setElapsed(now);
          if (now >= maxMs) finish(true);
        }, 250);
      })
      .catch(() => {
        if (!closed) {
          callbacks.current.onError('We cannot use your microphone. Allow it in your browser and try again.');
        }
      });

    return () => {
      closed = true;
      clearInterval(timer);
      if (recorder.current && recorder.current.state !== 'inactive') recorder.current.stop();
      recorder.current = null;
      release();
    };
  }, [finish, maxMs]);

  return (
    <div className="flex items-center gap-2" role="group" aria-label={tr('Voice message')}>
      <button
        type="button"
        onClick={() => finish(false)}
        aria-label={tr('Delete recording')}
        className="btn-secondary h-11 w-11 shrink-0 !px-0"
      >
        <Trash2 className="h-4 w-4" aria-hidden="true" />
      </button>
      <p className="flex min-h-[2.75rem] flex-1 items-center gap-2 rounded-lg bg-danger-50 px-4 text-sm font-semibold text-danger-700" role="status">
        <span className="h-2.5 w-2.5 animate-pulse rounded-full bg-danger-600" aria-hidden="true" />
        {ready ? tr('Recording') : tr('Starting…')}
        <span className="ml-auto tabular">{clock(elapsed)}</span>
      </p>
      <button
        type="button"
        disabled={!ready}
        onClick={() => finish(true)}
        aria-label={tr(sendLabel)}
        className="btn-primary h-11 w-11 shrink-0 !px-0"
      >
        {sendLabel === 'Send voice message' ? <Send className="h-4 w-4" aria-hidden="true" /> : <Check className="h-5 w-5" aria-hidden="true" />}
      </button>
    </div>
  );
}

export function VoicePlayer({ src, durationMs, mine }: { src: string; durationMs?: number | null; mine: boolean }) {
  const { translateMessage: tr } = useI18n();
  const audio = useRef<HTMLAudioElement>(null);
  const [playing, setPlaying] = useState(false);
  const [position, setPosition] = useState(0);
  const [failed, setFailed] = useState(false);
  const total = durationMs ?? 0;
  const share = total ? Math.min(100, (position / total) * 100) : 0;

  return (
    <div className="flex min-w-[13rem] items-center gap-3 px-2 py-1.5">
      <audio
        ref={audio}
        src={src}
        preload="none"
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => {
          setPlaying(false);
          setPosition(0);
        }}
        onTimeUpdate={(event) => setPosition(event.currentTarget.currentTime * 1000)}
        onError={() => {
          setPlaying(false);
          setFailed(true);
        }}
      />
      <button
        type="button"
        aria-label={tr(playing ? 'Pause' : 'Play voice message')}
        onClick={() => {
          const element = audio.current;
          if (!element) return;
          if (playing) return element.pause();
          setFailed(false);
          element.play().catch(() => setFailed(true));
        }}
        className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-full ${
          mine ? 'bg-white/20' : 'bg-brand-600 text-white dark:text-home-night'
        }`}
      >
        {playing ? <Pause className="h-5 w-5" aria-hidden="true" /> : <Play className="h-5 w-5" aria-hidden="true" />}
      </button>
      {failed ? (
        <span className="text-sm" role="alert">
          {tr('This voice message cannot be played here.')}
        </span>
      ) : (
        <>
          <span className={`h-1.5 flex-1 overflow-hidden rounded-full ${mine ? "bg-white/30" : "bg-ink-300"}`} aria-hidden="true">
            <span className="block h-full rounded-full bg-current" style={{ width: `${share}%` }} />
          </span>
          <span className="text-sm tabular">{clock(playing || position ? position : total)}</span>
        </>
      )}
    </div>
  );
}
