import { useEffect, useRef, useState } from 'react';
import { View } from 'react-native';
import { VoiceRecorder } from '@/src/components/chat/Voice';
import { Mic } from '@/src/components/icons';
import { Button } from '@/src/components/ui/Button';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { voiceApi } from '@/src/services/api/endpoints/voice';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { withSpoken } from '@/src/utils/spoken';

const MAX_MS = 30_000;

/**
 * Speak Kinyarwanda instead of typing. The words only go into the box: the
 * computer hears some of them wrong, so a person reads them before anything
 * is searched or sent. Nobody sees this until there is a speech server.
 */
export function SpeakKinyarwanda({ value, onChange, maxLength }: { value: string; onChange: (text: string) => void; maxLength: number }) {
  const { t } = useI18n();
  const { colors, typography } = useTheme();
  const [can, setCan] = useState(false);
  const [step, setStep] = useState<'ready' | 'recording' | 'reading' | 'check'>('ready');
  const [error, setError] = useState<string | null>(null);
  const spoken = useRef('');
  // The person can type while the words are on their way.
  const box = useRef({ value, onChange });
  box.current = { value, onChange };

  useEffect(() => {
    let open = true;
    voiceApi.enabled().then((enabled) => open && setCan(enabled), () => undefined);
    return () => {
      open = false;
    };
  }, []);
  if (!can) return null;

  async function read(file: { uri: string; name: string; type: string }) {
    setStep('reading');
    try {
      const { text } = await voiceApi.toText(file);
      box.current.onChange(withSpoken(box.current.value, spoken.current, text, maxLength));
      spoken.current = text;
      setStep('check');
    } catch (err) {
      setError(t(toApiError(err).status === 422 ? 'core.speakNothing' : 'core.speakAway'));
      setStep('ready');
    }
  }

  return (
    <View style={{ gap: 8 }}>
      {step === 'recording' ? (
        <>
          <Text style={[typography.small, { color: colors.textMuted }]}>
            {t('core.speakHow')} <Text style={[typography.bodyStrong, { color: colors.text }]}>“Nkeneye umufundi w’amazi i Kimironko ejo mu gitondo.”</Text>
          </Text>
          <VoiceRecorder
            maxMs={MAX_MS}
            doneLabel={t('core.speakDone')}
            onCancel={() => setStep('ready')}
            onError={(message) => {
              setError(message);
              setStep('ready');
            }}
            onSend={({ uri, name, type }) => void read({ uri, name, type })}
          />
        </>
      ) : (
        <Button
          label={t(step === 'reading' ? 'core.speakReading' : step === 'check' ? 'core.speakAgain' : 'core.speakRw')}
          icon={<Mic size={18} />}
          variant="secondary"
          size="sm"
          loading={step === 'reading'}
          disabled={step === 'reading'}
          onPress={() => {
            setError(null);
            setStep('recording');
          }}
        />
      )}
      {step === 'check' ? <Notice message={t('core.speakCheck')} /> : null}
      <Notice message={error} tone="error" />
    </View>
  );
}
