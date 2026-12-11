import { useRouter } from 'expo-router';
import { MessageCircle, Search, Star } from '@/src/components/icons';
import { useState } from 'react';
import { ActivityIndicator, StyleSheet, View } from 'react-native';
import { Text, TextInput } from '@/src/components/ui/Typography';
import { AppScreenHeader } from '@/src/components/ui/AppScreenHeader';
import { Avatar, Badge } from '@/src/components/ui/Badges';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { Card } from '@/src/components/ui/Card';
import { Screen } from '@/src/components/ui/Screen';
import { EmptyState, ErrorState } from '@/src/components/ui/States';
import { useProviderSearch } from '@/src/hooks/queries';
import { useI18n } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { useAuthStore } from '@/src/stores/auth.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import type { ProviderDetail } from '@/src/types/api';

export default function NewConversationScreen() {
  const router = useRouter();
  const { colors, spacing, typography, borderWidth, radius } = useTheme();
  const { t } = useI18n();
  const user = useAuthStore((state) => state.user);
  const [query, setQuery] = useState('');
  const [selected, setSelected] = useState<ProviderDetail | null>(null);
  const [body, setBody] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const providers = useProviderSearch({ q: query.trim() || undefined, limit: 20 });

  const isProvider = user?.role === 'PROVIDER';

  const start = async () => {
    if (!selected || sending) return;
    setSending(true);
    setError(null);
    try {
      const conversation = await messagingApi.createConversation(selected.id, body.trim() || undefined);
      setSelected(null);
      setBody('');
      router.replace({ pathname: '/messages/[id]', params: { id: conversation.id } });
    } catch (startError) {
      setError(toApiError(startError).message || t('messaging.startError'));
    } finally {
      setSending(false);
    }
  };

  if (isProvider) {
    return (
      <Screen>
        <AppScreenHeader title={t('messaging.new')} />
        <EmptyState
          icon={<MessageCircle size={28} color={colors.primary} />}
          title={t('messaging.title')}
          message={t('messaging.providerCannotStart')}
          actionLabel={t('messaging.showAll')}
          onAction={() => router.back()}
        />
      </Screen>
    );
  }

  return (
    <Screen contentStyle={{ gap: spacing.lg }}>
      <AppScreenHeader title={t('messaging.new')} subtitle={t('messaging.newNote')} />
      <View
        style={[
          styles.search,
          {
            backgroundColor: colors.surface,
            borderColor: colors.border,
            borderWidth: borderWidth.thin,
            borderRadius: radius.lg,
          },
        ]}
      >
        <Search size={18} color={colors.textMuted} />
        <TextInput
          accessibilityLabel={t('messaging.searchPeople')}
          placeholder={t('messaging.searchPeople')}
          placeholderTextColor={colors.textMuted}
          value={query}
          onChangeText={setQuery}
          style={[styles.input, { color: colors.text }]}
        />
      </View>

      {error ? <ErrorState message={error} onRetry={() => setError(null)} /> : null}

      {providers.isError ? (
        <ErrorState message={t('messaging.noPeopleBody')} onRetry={() => void providers.refetch()} />
      ) : providers.isPending ? (
        <ActivityIndicator color={colors.primary} style={styles.loading} />
      ) : providers.data?.items.length ? (
        <View style={{ gap: spacing.sm }}>
          {providers.data.items.map((provider) => (
            <Card
              key={provider.id}
              variant="elevated"
              onPress={() => {
                setSelected(provider);
                setError(null);
              }}
              style={styles.providerRow}
            >
              <Avatar uri={provider.avatarUrl} name={provider.businessName} size={48} />
              <View style={styles.providerDetail}>
                <Text style={[typography.bodyStrong, { color: colors.text }]} numberOfLines={1}>
                  {provider.businessName}
                </Text>
                <Text style={[typography.caption, { color: colors.textMuted }]} numberOfLines={2}>
                  {provider.description ?? provider.bio ?? ''}
                </Text>
                <View style={styles.meta}>
                  <Star size={13} color={colors.warning} />
                  <Text style={[typography.caption, { color: colors.textSecondary }]}>
                    {provider.rating.toFixed(1)} · {provider.reviewCount}
                  </Text>
                  {provider.verificationStatus === 'VERIFIED' ? (
                    <Badge label={t('messaging.verified')} tone="success" />
                  ) : null}
                  {provider.adminVerified ? <Badge label={t("ui.admin-verified")} tone="accent" /> : null}
                </View>
              </View>
            </Card>
          ))}
        </View>
      ) : (
        <EmptyState
          icon={<Search size={28} color={colors.primary} />}
          title={t('messaging.noPeople')}
          message={t('messaging.noPeopleBody')}
        />
      )}

      <BottomSheet
        visible={Boolean(selected)}
        title={selected?.businessName ?? t('messaging.startConversation')}
        onClose={() => !sending && setSelected(null)}
        footer={
          <View style={styles.actions}>
            <Button
              label={t('messaging.cancel')}
              variant="secondary"
              onPress={() => setSelected(null)}
              disabled={sending}
            />
            <Button
              label={sending ? t('messaging.starting') : t('messaging.startConversation')}
              onPress={() => void start()}
              disabled={sending}
            />
          </View>
        }
      >
        <Text style={[typography.small, { color: colors.textMuted }]}>{t('messaging.newNote')}</Text>
        <TextInput
          accessibilityLabel={t('messaging.messagePlaceholder')}
          placeholder={t('messaging.messagePlaceholder')}
          placeholderTextColor={colors.textMuted}
          value={body}
          onChangeText={setBody}
          multiline
          maxLength={5000}
          style={[
            styles.compose,
            { borderColor: colors.border, borderRadius: radius.lg, color: colors.text, backgroundColor: colors.surfaceAlt },
          ]}
        />
      </BottomSheet>
    </Screen>
  );
}

const styles = StyleSheet.create({
  search: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 12, minHeight: 48 },
  input: { flex: 1, fontSize: 14 },
  loading: { marginTop: 24 },
  providerRow: { flexDirection: 'row', gap: 12, alignItems: 'center' },
  providerDetail: { flex: 1, gap: 4 },
  meta: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  compose: { minHeight: 110, borderWidth: 1, padding: 12, marginTop: 12, textAlignVertical: 'top' },
  actions: { flexDirection: 'row', gap: 10 },
});
