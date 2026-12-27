import { Image } from 'expo-image';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import {
  Archive, BadgeCheck, Bell, BellRing, CalendarCheck, CreditCard, Images, Lightbulb, Lock, MessageCircle, ReceiptText, Sparkles, Star, Trash2,
} from '@/src/components/icons';
import { Avatar } from '@/src/components/ui/Badges';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { IconButton } from '@/src/components/ui/IconButton';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { NotificationItem } from '@/src/types/api';

const ICONS: [RegExp, typeof Bell][] = [
  [/^PROVIDER_TIP|^SERVICE_INFORMATION|^PROFILE_INCOMPLETE|^FIRST_REQUEST/, Lightbulb],
  [/MESSAGE/, MessageCircle],
  [/REVIEW/, Star],
  [/^BOOKING|^JOB_|^AGENCY|^DISPUTE/, CalendarCheck],
  [/QUOTE|OFFER|SERVICE_REQUEST|DEMAND/, ReceiptText],
  [/PAYMENT|REFUND|SUBSCRIPTION/, CreditCard],
  [/VERIF|LISTING/, BadgeCheck],
  [/PASSWORD|LOGIN|SECURITY|RESTRICT|FRAUD|TRUST/, Lock],
  [/HOME_REMINDER/, BellRing],
  [/NEW_WORK/, Images],
  [/DISCOVERY|MATCH|FAVORITE|ENGAGEMENT|BOOK_AGAIN|PERFORMANCE/, Sparkles],
];

const FACE = 46;

export function NotificationRow({
  item,
  onOpen,
  onArchive,
  onRemove,
}: {
  item: NotificationItem;
  /** With the page behind a button, or without one for the message itself. */
  onOpen: (url?: string) => void;
  onArchive?: () => void;
  onRemove: () => void;
}) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const [broken, setBroken] = useState(false);
  const text = (key: string) => (typeof item.data?.[key] === 'string' ? (item.data[key] as string) : undefined);
  const Icon = ICONS.find(([pattern]) => pattern.test(item.type))?.[1] ?? Bell;
  const name = text('avatarName');
  const picture = broken ? undefined : text('imageUrl');
  const unread = !item.readAt;
  const time = new Date(item.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', hour12: false });

  return (
    <Card onPress={() => onOpen()} style={[styles.card, unread && { backgroundColor: colors.goldSoft, borderColor: colors.gold }]}>
      <View>
        {name ? (
          <>
            <Avatar uri={text('avatarUrl')} name={name} size={FACE} />
            <View style={[styles.sign, { backgroundColor: colors.gold, borderColor: unread ? colors.goldSoft : colors.surface }]}>
              <Icon size={11} color="#17181A" />
            </View>
          </>
        ) : (
          <View style={[styles.face, { backgroundColor: unread ? colors.gold : colors.surfaceAlt }]}>
            <Icon size={21} color={unread ? '#17181A' : colors.text} />
          </View>
        )}
      </View>
      <View style={styles.fill}>
        <View style={styles.top}>
          <View style={styles.fill}>
            <Text style={[typography.bodyStrong, { color: colors.text }]}>{item.title}</Text>
            <Text style={[typography.caption, { color: colors.textMuted }]}>{time}</Text>
          </View>
          {onArchive ? (
            <IconButton icon={<Archive size={17} />} label={t('notifications.archive')} onPress={onArchive} />
          ) : (
            <IconButton icon={<Trash2 size={17} />} label={t('notifications.delete')} onPress={onRemove} />
          )}
        </View>
        {item.body ? <Text style={[typography.small, { color: colors.textSecondary }]}>{item.body}</Text> : null}
        {picture ? (
          <Image source={{ uri: picture }} style={styles.picture} contentFit="cover" transition={150} onError={() => setBroken(true)} />
        ) : null}
        {item.actions?.length ? (
          <View style={styles.actions}>
            {item.actions.map((action, index) => (
              <Button
                key={action.id}
                label={action.label}
                size="sm"
                variant={index === 0 && unread ? 'primary' : 'secondary'}
                onPress={() => onOpen(action.href)}
              />
            ))}
          </View>
        ) : null}
      </View>
    </Card>
  );
}

const styles = StyleSheet.create({
  card: { flexDirection: 'row', gap: spacing.md, alignItems: 'flex-start' },
  face: { width: FACE, height: FACE, borderRadius: FACE / 2, alignItems: 'center', justifyContent: 'center' },
  sign: { position: 'absolute', right: -4, bottom: -4, width: 22, height: 22, borderRadius: 11, borderWidth: 2, alignItems: 'center', justifyContent: 'center' },
  fill: { flex: 1, minWidth: 0, gap: 2 },
  top: { flexDirection: 'row', alignItems: 'flex-start', gap: spacing.sm },
  picture: { width: '100%', aspectRatio: 16 / 9, borderRadius: radius.md, marginTop: spacing.sm },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
});
