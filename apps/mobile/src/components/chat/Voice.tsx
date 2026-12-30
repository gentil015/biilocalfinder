import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, View } from 'react-native';
import {
  requestRecordingPermissionsAsync,
  setAudioModeAsync,
  useAudioPlayer,
  useAudioPlayerStatus,
  useAudioRecorder,
  type RecordingOptions,
} from 'expo-audio';
import { Check, Pause, Play, Send, Trash2 } from '@/src/components/icons';
import { IconButton } from '@/src/components/ui/IconButton';
import { Text } from '@/src/components/ui/Typography';
import { clock, type OutboxFile } from '@/src/features/messaging/chat';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius } from '@/src/theme/metrics';

const MAX_VOICE_MS = 3 * 60_000;

// Speech, not music: small enough to send on a weak network, and MP4/AAC plays
// on every phone and in every browser.
const SPEECH: RecordingOptions = {
  extension: '.m4a',
  sampleRate: 22_050,
  numberOfChannels: 1,
  bitRate: 32_000,
  android: { outputFormat: 'mpeg4', audioEncoder: 'aac' },
  ios: { outputFormat: 'aac ', audioQuality: 64, linearPCMBitDepth: 16, linearPCMIsBigEndian: false, linearPCMIsFloat: false },
  web: { mimeType: 'audio/webm', bitsPerSecond: 32_000 },
};

/** Replaces the text box while recording. Starts as soon as it appears. */
export function VoiceRecorder({
  onSend,
  onCancel,
  onError,
  maxMs = MAX_VOICE_MS,
  doneLabel,
}: {
  onSend: (voice: OutboxFile) => void;
  onCancel: () => void;
  onError: (message: string) => void;
  maxMs?: number;
  /** Shown in place of “Send”, where the recording is not sent to a person. */
  doneLabel?: string;
}) {
  const { t } = useI18n();
  const { colors, typography, hit } = useTheme();
  const recorder = useAudioRecorder(SPEECH);
  const [elapsed, setElapsed] = useState(0);
  const [ready, setReady] = useState(false);
  const startedAt = useRef(0);
  const done = useRef(false);

  const finish = async (send: boolean) => {
    if (done.current) return;
    done.current = true;
    const durationMs = startedAt.current ? Date.now() - startedAt.current : 0;
    try {
      if (startedAt.current) await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
    } catch {
      if (send) return onError(t('core.chatMicFailed'));
    }
    if (!send) return onCancel();
    if (durationMs < 700 || !recorder.uri) return onError(t('core.chatTooShort'));
    onSend({ uri: recorder.uri, name: 'voice.m4a', type: 'audio/mp4', durationMs });
  };
  const finishRef = useRef(finish);
  finishRef.current = finish;

  useEffect(() => {
    let closed = false;
    void (async () => {
      try {
        const { granted } = await requestRecordingPermissionsAsync();
        if (!granted) throw new Error('microphone refused');
        await setAudioModeAsync({ allowsRecording: true, playsInSilentMode: true });
        await recorder.prepareToRecordAsync();
        if (closed) return;
        recorder.record();
        startedAt.current = Date.now();
        setReady(true);
      } catch {
        if (closed || done.current) return;
        done.current = true;
        onError(t('core.chatMicFailed'));
      }
    })();
    const timer = setInterval(() => {
      if (!startedAt.current) return;
      const now = Date.now() - startedAt.current;
      setElapsed(now);
      if (now >= maxMs) void finishRef.current(true);
    }, 250);
    return () => {
      closed = true;
      clearInterval(timer);
      // Leaving the chat stops the microphone; the recorder itself is released
      // by its hook.
      if (!done.current) {
        done.current = true;
        void setAudioModeAsync({ allowsRecording: false }).catch(() => undefined);
      }
    };
    // Runs once: the recorder belongs to this appearance of the component.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return (
    <View style={styles.row}>
      <IconButton icon={<Trash2 size={19} />} label={t('core.chatDeleteRecording')} size={hit.min} onPress={() => void finish(false)} />
      <View accessibilityLiveRegion="polite" style={[styles.recording, { backgroundColor: colors.dangerSoft }]}>
        <View style={[styles.dot, { backgroundColor: colors.danger }]} />
        <Text style={[typography.bodyStrong, { color: colors.danger, flex: 1 }]}>
          {ready ? t('core.chatRecording') : t('core.chatStarting')}
        </Text>
        <Text style={[typography.bodyStrong, { color: colors.danger }]}>{clock(elapsed)}</Text>
      </View>
      <IconButton
        icon={doneLabel ? <Check size={20} /> : <Send size={18} />}
        label={doneLabel ?? t('core.chatSendVoice')}
        variant="primary"
        size={hit.min}
        disabled={!ready}
        onPress={() => void finish(true)}
      />
    </View>
  );
}

export function VoicePlayer({ uri, durationMs, tint }: { uri: string; durationMs?: number | null; tint: string }) {
  const { t } = useI18n();
  const { typography } = useTheme();
  const player = useAudioPlayer({ uri });
  const status = useAudioPlayerStatus(player);
  const total = durationMs || status.duration * 1000 || 0;
  const position = status.currentTime * 1000;
  const share = total ? Math.min(1, position / total) : 0;

  return (
    <View style={styles.player}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={status.playing ? t('core.chatPause') : t('core.chatPlay')}
        hitSlop={6}
        onPress={() => {
          if (status.playing) return player.pause();
          if (status.didJustFinish || (total > 0 && position >= total - 250)) void player.seekTo(0);
          player.play();
        }}
        style={[styles.play, { borderColor: tint }]}
      >
        {status.playing ? <Pause size={20} color={tint} /> : <Play size={20} color={tint} />}
      </Pressable>
      <View style={styles.track}>
        <View style={[styles.line, { backgroundColor: tint, opacity: 0.3 }]} />
        <View style={[styles.line, { backgroundColor: tint, width: `${share * 100}%` }]} />
      </View>
      <Text style={[typography.caption, { color: tint }]}>{clock(status.playing || position > 0 ? position : total)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 8, flex: 1 },
  recording: { flex: 1, minHeight: 44, borderRadius: radius.md, flexDirection: 'row', alignItems: 'center', gap: 8, paddingHorizontal: 14 },
  dot: { width: 10, height: 10, borderRadius: 5 },
  player: { flexDirection: 'row', alignItems: 'center', gap: 10, minWidth: 200 },
  play: { width: 44, height: 44, borderRadius: 22, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  track: { flex: 1, height: 5, justifyContent: 'center' },
  line: { position: 'absolute', left: 0, right: 0, height: 5, borderRadius: 3 },
});
