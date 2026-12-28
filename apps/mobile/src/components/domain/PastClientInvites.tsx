import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { Button } from '@/src/components/ui/Button';
import { Card, SectionHeader } from '@/src/components/ui/Card';
import { Input } from '@/src/components/ui/Input';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { providerApi } from '@/src/services/api/endpoints/provider';
import { toApiError } from '@/src/services/api/errors';
import { useAppStore } from '@/src/stores/app.store';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import { shareOnWhatsApp } from '@/src/utils/share';

/** A new provider has no reviews yet: people who hired them before can write. */
export function PastClientInvites() {
  const { t } = useI18n();
  const { colors } = useTheme();
  const queryClient = useQueryClient();
  const workspaceId = useAppStore((state) => state.activeWorkspaceId);
  const queryKey = ['provider', 'past-clients', workspaceId];
  const list = useQuery({ queryKey, queryFn: providerApi.pastClients });
  const [name, setName] = useState('');
  const refresh = () => queryClient.invalidateQueries({ queryKey });
  const share = (link: string) => void shareOnWhatsApp(`${t('core.pastMessage')} ${link}`);

  const invite = useMutation({
    mutationFn: () => providerApi.invitePastClient(name.trim()),
    onSuccess: ({ link }) => {
      setName('');
      void refresh();
      share(link);
    },
  });
  const cancel = useMutation({ mutationFn: providerApi.cancelPastClient, onSuccess: refresh });

  if (!list.data) return null;
  const error = invite.error ?? cancel.error;
  return (
    <Card>
      <SectionHeader title={t('core.pastAsk')} subtitle={t('core.pastAskBody')} />
      <Notice message={error ? toApiError(error).message : null} tone="error" />
      {list.data.left > 0 ? (
        <>
          <Input label={t('core.pastName')} value={name} onChangeText={setName} maxLength={60} />
          <Button label={t('core.pastSend')} disabled={!name.trim()} loading={invite.isPending} onPress={() => invite.mutate()} />
        </>
      ) : null}
      {list.data.items.map((item) => (
        <View key={item.id} style={[styles.item, { borderTopColor: colors.border }]}>
          <Text style={[typography.bodyStrong, { color: colors.text }]}>{item.name}</Text>
          <Text style={[typography.small, { color: colors.textSecondary }]}>{t(`core.past${item.status}`)}</Text>
          {item.comment ? <Text style={[typography.body, { color: colors.textSecondary }]}>{item.comment}</Text> : null}
          {item.link ? (
            <View style={styles.row}>
              <Button label={t('core.pastAgain')} size="sm" variant="secondary" onPress={() => share(item.link!)} />
              <Button label={t('core.delete')} size="sm" variant="ghost" disabled={cancel.isPending} onPress={() => cancel.mutate(item.id)} />
            </View>
          ) : null}
        </View>
      ))}
    </Card>
  );
}

const styles = StyleSheet.create({
  item: { borderTopWidth: StyleSheet.hairlineWidth, paddingTop: spacing.md, gap: spacing.xs },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
});
