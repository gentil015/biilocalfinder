import { Linking, Pressable, StyleSheet, View } from 'react-native';
import { Image } from 'expo-image';
import { AlertCircle, Check, CheckCheck, Clock, FileText, Navigation, Video } from '@/src/components/icons';
import { TileMap } from '@/src/components/chat/TileMap';
import { VoicePlayer } from '@/src/components/chat/Voice';
import { Text } from '@/src/components/ui/Typography';
import { directionsUrl, messagePreview } from '@/src/features/messaging/chat';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { borderWidth, radius } from '@/src/theme/metrics';
import type { ChatMessage } from '@/src/types/api';

export type ChatStatus = 'sending' | 'waiting' | 'failed' | 'sent' | 'read';

const TICKS = {
  sending: { Icon: Clock, key: 'core.chatSending' },
  waiting: { Icon: Clock, key: 'core.chatWaiting' },
  failed: { Icon: AlertCircle, key: 'core.chatNotSent' },
  sent: { Icon: Check, key: 'core.chatSent' },
  read: { Icon: CheckCheck, key: 'core.chatRead' },
} as const;

/** One message. Tapping it opens what can be done with it; media open themselves. */
export function ChatBubble({
  message,
  mine,
  status,
  translation,
  userId,
  onPress,
}: {
  message: ChatMessage;
  mine: boolean;
  status?: ChatStatus;
  translation?: string;
  userId?: string;
  onPress?: () => void;
}) {
  const { t, date } = useI18n();
  const { colors, typography } = useTheme();
  const ink = mine && !message.deletedAt ? colors.white : colors.text;
  const files = message.attachments ?? [];
  const located = message.latitude != null && message.longitude != null;
  const tick = status ? TICKS[status] : null;
  const open = (url?: string) => (url ? void Linking.openURL(url).catch(() => undefined) : undefined);
  const reactions = [...new Set((message.reactions ?? []).map((reaction) => reaction.emoji))];

  return (
    <View style={{ alignSelf: mine ? 'flex-end' : 'flex-start', maxWidth: '86%' }}>
      <Pressable
        // A message with its own buttons (play, open map) must not hide them from a
        // screen reader by being one big button itself.
        accessible={!located && files.length === 0}
        accessibilityRole={onPress ? 'button' : undefined}
        accessibilityHint={onPress ? t('core.chatOptions') : undefined}
        disabled={!onPress}
        onPress={onPress}
        onLongPress={onPress}
        style={({ pressed }) => [
          styles.bubble,
          message.deletedAt
            ? { borderWidth: borderWidth.thin, borderStyle: 'dashed', borderColor: colors.borderStrong }
            : mine
              ? { backgroundColor: colors.primary, borderBottomRightRadius: 4 }
              : { backgroundColor: colors.surface, borderWidth: borderWidth.thin, borderColor: colors.border, borderBottomLeftRadius: 4 },
          pressed && styles.pressed,
        ]}
      >
        {message.replyTo ? (
          <View style={[styles.quote, { borderLeftColor: ink }]}>
            <Text numberOfLines={2} style={[typography.caption, { color: ink }]}>
              {messagePreview(message.replyTo, t)}
            </Text>
          </View>
        ) : null}

        {message.deletedAt ? (
          <Text style={[typography.small, { color: colors.textMuted, fontStyle: 'italic' }]}>{t('core.chatDeleted')}</Text>
        ) : located ? (
          <View style={styles.location}>
            <TileMap point={{ latitude: message.latitude!, longitude: message.longitude! }} height={120} />
            <Text style={[typography.bodyStrong, { color: ink }]}>{message.locationLabel || t('core.chatLocation')}</Text>
            <Pressable
              accessibilityRole="link"
              onPress={() => open(directionsUrl(message.latitude!, message.longitude!))}
              style={styles.link}
            >
              <Navigation size={18} color={ink} />
              <Text style={[typography.bodyStrong, { color: ink, textDecorationLine: 'underline' }]}>
                {t('core.chatShowWay')}
              </Text>
            </Pressable>
          </View>
        ) : (
          <>
            {files.map((file, index) => {
              const mime = file.mimeType ?? '';
              const key = `${file.storageKey}-${index}`;
              if (mime.startsWith('audio/') && file.url) {
                return <VoicePlayer key={key} uri={file.url} durationMs={file.durationMs} tint={ink} />;
              }
              if (mime.startsWith('video/') || mime === 'application/pdf') {
                const Icon = mime === 'application/pdf' ? FileText : Video;
                return (
                  <Pressable key={key} accessibilityRole="link" onPress={() => open(file.url)} style={styles.link}>
                    <Icon size={20} color={ink} />
                    <Text style={[typography.bodyStrong, { color: ink, textDecorationLine: 'underline', flexShrink: 1 }]}>
                      {mime === 'application/pdf' ? file.fileName || t('core.chatDocument') : t('messaging.video')}
                    </Text>
                  </Pressable>
                );
              }
              return (
                <Pressable
                  key={key}
                  accessibilityRole="imagebutton"
                  accessibilityLabel={t('messaging.photo')}
                  onPress={() => open(file.url)}
                >
                  <Image source={{ uri: file.url }} style={styles.photo} contentFit="cover" cachePolicy="memory-disk" />
                </Pressable>
              );
            })}
            {message.body?.trim() ? <Text style={[typography.body, { color: ink }]}>{message.body}</Text> : null}
          </>
        )}

        {translation ? (
          <View style={[styles.translation, { borderTopColor: ink }]}>
            <Text style={[typography.caption, { color: ink }]}>{t('messaging.translation')}</Text>
            <Text style={[typography.body, { color: ink }]}>{translation}</Text>
          </View>
        ) : null}

        <View style={styles.meta}>
          {message.editedAt && !message.deletedAt ? (
            <Text style={[typography.caption, { color: ink }]}>{t('core.chatEdited')}</Text>
          ) : null}
          <Text style={[typography.caption, { color: ink }]}>
            {date(message.createdAt, { hour: 'numeric', minute: '2-digit' })}
          </Text>
          {tick && !message.deletedAt ? (
            <View accessible accessibilityLabel={t(tick.key)} style={styles.tick}>
              <tick.Icon size={14} color={ink} />
              {status === 'waiting' || status === 'failed' ? (
                <Text style={[typography.caption, { color: ink }]}>{t(tick.key)}</Text>
              ) : null}
            </View>
          ) : null}
        </View>
      </Pressable>
      {reactions.length ? (
        <View style={[styles.reactions, { alignSelf: mine ? 'flex-end' : 'flex-start' }]}>
          {reactions.map((emoji) => {
            const all = message.reactions!.filter((reaction) => reaction.emoji === emoji);
            return (
              <Text
                key={emoji}
                style={[
                  styles.reaction,
                  {
                    backgroundColor: colors.surface,
                    borderColor: all.some((reaction) => reaction.userId === userId) ? colors.primary : colors.border,
                    color: colors.text,
                  },
                ]}
              >
                {emoji}
                {all.length > 1 ? ` ${all.length}` : ''}
              </Text>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bubble: { borderRadius: radius.lg, paddingHorizontal: 14, paddingVertical: 10, gap: 6 },
  pressed: { opacity: 0.88 },
  quote: { borderLeftWidth: 3, paddingLeft: 8, paddingVertical: 2, opacity: 0.85 },
  location: { width: 240, maxWidth: '100%', gap: 8 },
  link: { flexDirection: 'row', alignItems: 'center', gap: 8, minHeight: 44 },
  photo: { width: 220, height: 165, borderRadius: radius.md },
  translation: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: 6 },
  meta: { flexDirection: 'row', alignItems: 'center', justifyContent: 'flex-end', gap: 5, opacity: 0.85 },
  tick: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  reactions: { flexDirection: 'row', gap: 4, marginTop: -6, paddingHorizontal: 8 },
  reaction: { borderWidth: 1, borderRadius: 999, paddingHorizontal: 7, paddingVertical: 2, fontSize: 13, overflow: 'hidden' },
});
