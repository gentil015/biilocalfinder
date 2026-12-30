'use client';

import { useEffect, useRef, useState } from 'react';
import { LoaderCircle, Mic } from 'lucide-react';
import { VoiceRecorder, canRecordVoice } from '@/components/chat/voice';
import { useI18n } from '@/components/locale-provider';
import { ApiError, voiceApi } from '@/lib/api';
import { withSpoken } from '@/lib/spoken';

const MAX_MS = 30_000;
let asked: Promise<boolean> | null = null;

/** True when there is a speech server and this browser can record. */
export function useCanSpeakKinyarwanda(): boolean {
  const [can, setCan] = useState(false);
  useEffect(() => {
    if (!canRecordVoice()) return;
    let open = true;
    asked ??= voiceApi.enabled().catch(() => {
      asked = null;
      return false;
    });
    void asked.then((enabled) => open && setCan(enabled));
    return () => {
      open = false;
    };
  }, []);
  return can;
}

/**
 * Speak Kinyarwanda instead of typing. The words only go into the box: the
 * computer hears some of them wrong, so a person reads them before anything
 * is searched or sent.
 */
export function SpeakKinyarwanda({
  boxId,
  value,
  onChange,
  maxLength,
  className = '',
}: {
  boxId: string;
  value: string;
  onChange: (text: string) => void;
  maxLength: number;
  className?: string;
}) {
  const { translateMessage: tr } = useI18n();
  const can = useCanSpeakKinyarwanda();
  const [step, setStep] = useState<'ready' | 'recording' | 'reading' | 'check'>('ready');
  const [error, setError] = useState<string | null>(null);
  const spoken = useRef('');
  // The person can type while the words are on their way.
  const box = useRef({ value, onChange });
  box.current = { value, onChange };
  if (!can) return null;

  async function read(file: File) {
    setStep('reading');
    try {
      const { text } = await voiceApi.toText(file);
      box.current.onChange(withSpoken(box.current.value, spoken.current, text, maxLength));
      spoken.current = text;
      setStep('check');
      document.getElementById(boxId)?.focus();
    } catch (err) {
      setError(err instanceof ApiError && err.status ? err.message : 'We cannot listen now. Try again in a minute, or type your words.');
      setStep('ready');
    }
  }

  return (
    <div className={className}>
      {step === 'recording' ? (
        <>
          <p className="mb-2 text-sm text-ink-700">
            {tr('Say the service, the place and the day. For example:')}{' '}
            <span lang="rw" className="font-semibold text-ink-950">“Nkeneye umufundi w’amazi i Kimironko ejo mu gitondo.”</span>
          </p>
          <VoiceRecorder
            maxMs={MAX_MS}
            sendLabel="Done speaking"
            onCancel={() => setStep('ready')}
            onError={(message) => {
              setError(message);
              setStep('ready');
            }}
            onSend={({ file, url }) => {
              URL.revokeObjectURL(url);
              void read(file);
            }}
          />
        </>
      ) : (
        <button
          type="button"
          disabled={step === 'reading'}
          onClick={() => {
            setError(null);
            setStep('recording');
          }}
          className="btn-secondary"
        >
          {step === 'reading' ? <LoaderCircle className="h-5 w-5 animate-spin" aria-hidden="true" /> : <Mic className="h-5 w-5" aria-hidden="true" />}
          {tr(step === 'reading' ? 'Writing your words…' : step === 'check' ? 'Speak again' : 'Speak Kinyarwanda')}
        </button>
      )}
      <div role="status">
        {step === 'check' && <p className="alert alert-info mt-2">{tr('Read your words and correct them. The computer can hear a word wrong.')}</p>}
      </div>
      {error && <p className="error-text mt-2" role="alert">{tr(error)}</p>}
    </div>
  );
}
