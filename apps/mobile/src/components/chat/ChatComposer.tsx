import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import { Camera, Images, MapPin, MessageSquareText, Mic, Plus, Send, Sparkles, X } from '@/src/components/icons';
import { LocationSheet } from '@/src/components/chat/LocationSheet';
import { VoiceRecorder } from '@/src/components/chat/Voice';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { IconButton } from '@/src/components/ui/IconButton';
import { MenuRow } from '@/src/components/ui/MenuRow';
import { Notice } from '@/src/components/ui/Notice';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { MAX_FILES, MAX_UPLOAD_BYTES, messagePreview, type OutboxItem } from '@/src/features/messaging/chat';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius } from '@/src/theme/metrics';
import type { ChatMessage } from '@/src/types/api';

const CLIENT_PHRASES = ['core.sayAvailable', 'core.sayCost', 'core.sayWhen', 'core.sayLocation', 'core.sayThanks'] as const;
const PROVIDER_PHRASES = [
  'core.sayHello',
  'core.sayPhoto',
  'core.sayLocation',
  'core.sayOnMyWay',
  'core.sayArrived',
  'core.sayFinished',
] as const;

export const quickPhrases = (isProvider: boolean) => (isProvider ? PROVIDER_PHRASES : CLIENT_PHRASES);

export type AssistMode = 'suggest-reply' | 'summary' | 'clarify';

export function ChatComposer({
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
  replyTo: ChatMessage | null;
  editing: ChatMessage | null;
  onCancelContext: () => void;
  onSend: (message: Pick<OutboxItem, 'body' | 'location' | 'files'>) => void;
  onSaveEdit: (text: string) => void;
  onAssist: (mode: AssistMode) => void;
}) {
  const { t } = useI18n();
  const { colors, typography, borderWidth, hit } = useTheme();
  const [sheet, setSheet] = useState<'more' | 'phrases' | 'help' | 'location' | null>(null);
  const [recording, setRecording] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const context = editing ?? replyTo;
  const text = body.trim();

  const submit = () => {
    if (!text) return;
    if (editing) onSaveEdit(text);
    else onSend({ body: text });
  };

  const pick = async (from: 'camera' | 'library') => {
    setSheet(null);
    setError(null);
    try {
      if (from === 'camera') {
        const { granted } = await ImagePicker.requestCameraPermissionsAsync();
        if (!granted) return setError(t('core.chatCameraOff'));
      }
      const result =
        from === 'camera'
          ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.6 })
          : await ImagePicker.launchImageLibraryAsync({
              mediaTypes: ['images', 'videos'],
              allowsMultipleSelection: true,
              selectionLimit: MAX_FILES,
              quality: 0.6,
              videoMaxDuration: 60,
            });
      if (result.canceled || !result.assets.length) return;
      if (result.assets.some((asset) => (asset.fileSize ?? 0) > MAX_UPLOAD_BYTES)) {
        return setError(t('core.chatTooLarge'));
      }
      onSend({
        ...(text && !editing ? { body: text } : {}),
        files: result.assets.map((asset) => ({
          uri: asset.uri,
          name: asset.fileName ?? asset.uri.split('/').pop() ?? 'photo.jpg',
          type: asset.mimeType ?? (asset.type === 'video' ? 'video/mp4' : 'image/jpeg'),
        })),
      });
    } catch {
      setError(t('messaging.uploadError'));
    }
  };

  const assist = (mode: AssistMode) => {
    setSheet(null);
    onAssist(mode);
  };
  const icon = (Icon: typeof Plus) => <Icon size={22} color={colors.primary} />;

  return (
    <View style={[styles.root, { backgroundColor: colors.background, borderTopColor: colors.border, borderTopWidth: borderWidth.thin }]}>
      {context ? (
        <View style={[styles.context, { borderLeftColor: colors.primary, backgroundColor: colors.surfaceAlt }]}>
          <View style={styles.contextText}>
            <Text style={[typography.caption, { color: colors.primary }]}>
              {editing ? t('core.chatChange') : t('core.chatReplyingTo')}
            </Text>
            <Text numberOfLines={1} style={[typography.small, { color: colors.textSecondary }]}>
              {messagePreview(context, t)}
            </Text>
          </View>
          <IconButton icon={<X size={18} />} label={t('common.cancel')} variant="ghost" onPress={onCancelContext} />
        </View>
      ) : null}
      <Notice message={error} tone="error" />

      {recording ? (
        <VoiceRecorder
          onCancel={() => setRecording(false)}
          onError={(message) => {
            setRecording(false);
            setError(message);
          }}
          onSend={(voice) => {
            setRecording(false);
            onSend({ files: [voice] });
          }}
        />
      ) : (
        <View style={styles.row}>
          {!editing ? (
            <IconButton icon={<Plus size={22} />} label={t('core.chatMore')} size={hit.min} onPress={() => setSheet('more')} />
          ) : null}
          <TextInput
            accessibilityLabel={t('messaging.messagePlaceholder')}
            placeholder={t('messaging.messagePlaceholder')}
            placeholderTextColor={colors.textMuted}
            style={[styles.input, { backgroundColor: colors.surfaceAlt, color: colors.text, borderColor: colors.border }]}
            value={body}
            onChangeText={onBody}
            multiline
            maxLength={5000}
          />
          {text || editing ? (
            <IconButton
              icon={<Send size={18} />}
              label={editing ? t('core.chatSave') : t('messaging.send')}
              variant="primary"
              size={hit.min}
              disabled={!text}
              onPress={submit}
            />
          ) : (
            <IconButton
              icon={<Mic size={20} />}
              label={t('core.chatRecord')}
              variant="primary"
              size={hit.min}
              onPress={() => {
                setError(null);
                setRecording(true);
              }}
            />
          )}
        </View>
      )}

      <BottomSheet visible={sheet === 'more'} title={t('core.chatSend')} onClose={() => setSheet(null)}>
        <View style={styles.menu}>
          <MenuRow icon={icon(Camera)} label={t('core.chatTakePhoto')} onPress={() => void pick('camera')} />
          <MenuRow icon={icon(Images)} label={t('core.chatPhotoVideo')} onPress={() => void pick('library')} />
          <MenuRow icon={icon(MapPin)} label={t('core.chatLocation')} onPress={() => setSheet('location')} />
          <MenuRow icon={icon(MessageSquareText)} label={t('core.chatReady')} onPress={() => setSheet('phrases')} />
          <MenuRow icon={icon(Sparkles)} label={t('core.chatHelpWrite')} onPress={() => setSheet('help')} />
        </View>
      </BottomSheet>
      <BottomSheet visible={sheet === 'phrases'} title={t('core.chatReady')} onClose={() => setSheet(null)}>
        <View style={styles.menu}>
          <Text style={[typography.caption, { color: colors.textMuted }]}>{t('core.chatReadyHint')}</Text>
          {quickPhrases(isProvider).map((phrase) => (
            <MenuRow
              key={phrase}
              icon={icon(MessageSquareText)}
              label={t(phrase)}
              onPress={() => {
                onBody(t(phrase));
                setSheet(null);
              }}
            />
          ))}
        </View>
      </BottomSheet>
      <BottomSheet visible={sheet === 'help'} title={t('core.chatHelpWrite')} onClose={() => setSheet(null)}>
        <View style={styles.menu}>
          <MenuRow icon={icon(Sparkles)} label={t('messaging.suggestReply')} onPress={() => assist('suggest-reply')} />
          <MenuRow icon={icon(Sparkles)} label={t('messaging.summarize')} onPress={() => assist('summary')} />
          <MenuRow icon={icon(Sparkles)} label={t('messaging.whatToAsk')} onPress={() => assist('clarify')} />
        </View>
      </BottomSheet>
      <LocationSheet
        visible={sheet === 'location'}
        onClose={() => setSheet(null)}
        onSend={(location) => {
          setSheet(null);
          onSend({ location });
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { padding: 10, gap: 8 },
  row: { flexDirection: 'row', alignItems: 'flex-end', gap: 8 },
  input: { flex: 1, minHeight: 44, maxHeight: 120, borderRadius: radius.md, paddingHorizontal: 12, paddingVertical: 11, borderWidth: 1 },
  context: { flexDirection: 'row', alignItems: 'center', borderLeftWidth: 4, borderRadius: radius.sm, paddingLeft: 10 },
  contextText: { flex: 1, paddingVertical: 6 },
  menu: { gap: 6 },
});
