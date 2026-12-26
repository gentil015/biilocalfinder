'use client';

import { useCallback, useEffect, useRef, useState } from 'react';

const recognizer = () => (window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition;

/** Speak instead of typing, with the browser's own speech recognition. */
export function useDictation(locale: string, onText: (text: string) => void) {
  const [supported, setSupported] = useState(false);
  const [listening, setListening] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const current = useRef<any>(null);

  useEffect(() => {
    setSupported(!!recognizer());
    return () => current.current?.abort?.();
  }, []);

  const toggle = useCallback(() => {
    if (listening) return current.current?.stop();
    const Recognition = recognizer();
    if (!Recognition) return setError('Voice input is not supported in this browser.');
    const recognition = new Recognition();
    current.current = recognition;
    recognition.lang = locale;
    recognition.interimResults = true;
    recognition.onresult = (event: any) =>
      onText(Array.from(event.results, (result: any) => result[0]?.transcript ?? '').join(' '));
    recognition.onerror = (event: any) => {
      if (event.error !== 'aborted') setError('We could not hear you. Allow the microphone or type instead.');
    };
    recognition.onend = () => setListening(false);
    setError(null);
    setListening(true);
    recognition.start();
  }, [listening, locale, onText]);

  return { supported, listening, error, toggle };
}
