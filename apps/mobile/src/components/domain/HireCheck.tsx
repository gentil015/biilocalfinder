import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { StyleSheet, View } from 'react-native';
import { CalendarDays } from '@/src/components/icons';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { Input } from '@/src/components/ui/Input';
import { MonthCalendar } from '@/src/components/ui/MonthCalendar';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useMoneyLabel } from '@/src/components/domain/Pricing';
import { useI18n } from '@/src/i18n';
import { messagingApi } from '@/src/services/api/endpoints/messaging';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import type { HireQuestion } from '@/src/types/api';
import { isoDate } from '@/src/utils/format';

/** Talked here but not booked here: "did you hire this provider?", and the provider's yes or no. */
export function HireCheck({
  conversationId,
  hire,
  name,
  request,
  offered,
  onChanged,
}: {
  conversationId: string;
  hire: HireQuestion;
  name: string;
  request?: { createdAt?: string } | null;
  /** The provider's price that was never accepted. */
  offered?: string | number | null;
  onChanged: () => void;
}) {
  const { t, date } = useI18n();
  const money = useMoneyLabel();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [price, setPrice] = useState(offered ? String(Number(offered)) : '');
  const [day, setDay] = useState('');
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const asking = hire.step === 'ASK';
  const answer = useMutation({
    mutationFn: (yes: boolean): Promise<unknown> =>
      asking
        ? messagingApi.answerHire(conversationId, yes ? { hired: true, price: Number(price), doneOn: day } : { hired: false })
        : messagingApi.confirmHire(conversationId, yes),
    onSuccess: () => {
      setOpen(false);
      onChanged();
    },
    onError: (error) => setProblem(toApiError(error).message),
  });
  const send = (yes: boolean) => {
    setProblem(null);
    answer.mutate(yes);
  };
  const text = [typography.small, { color: colors.text }];
  const notice = problem ? <Notice message={problem} tone="error" /> : null;

  if (hire.step === 'WAIT') {
    return (
      <View style={[styles.bar, { backgroundColor: colors.primarySoft }]}>
        <Text style={text}>{t('core.hireWait', { name })}</Text>
      </View>
    );
  }

  return (
    <View style={[styles.bar, { backgroundColor: colors.primarySoft }]}>
      <Text accessibilityRole="header" style={[typography.bodyStrong, { color: colors.text }]}>{t(asking ? 'core.hireAsk' : 'core.hireConfirm', { name })}</Text>
      <Text style={text}>
        {asking
          ? t('core.hireAskBody')
          : t('core.hireConfirmBody', {
              price: money(hire.price, hire.currency),
              day: hire.doneOn ? date(`${hire.doneOn.slice(0, 10)}T00:00:00`, { dateStyle: 'medium' }) : '',
            })}
      </Text>
      <View style={styles.buttons}>
        <Button label={t(asking ? 'core.hireYes' : 'core.hireConfirmYes')} size="sm" disabled={answer.isPending} onPress={() => (asking ? setOpen(true) : send(true))} />
        <Button label={t('core.hireNo')} size="sm" variant="secondary" disabled={answer.isPending} onPress={() => send(false)} />
      </View>
      {open ? null : notice}
      {asking ? (
        <BottomSheet
          visible={open}
          title={t('core.hireAsk', { name })}
          onClose={() => setOpen(false)}
          footer={
            <Button
              label={t('core.hireSend')}
              loading={answer.isPending}
              fullWidth
              onPress={() => (Number(price) >= 1 && day ? send(true) : setProblem(t('core.hireNeed')))}
            />
          }
        >
          <View style={styles.form}>
            <Text style={[typography.small, { color: colors.textMuted }]}>{t('core.hireFormHint', { name })}</Text>
            <Input label={t('core.hirePrice')} value={price} onChangeText={setPrice} keyboardType="numeric" required />
            <View style={styles.day}>
              <FieldLabel label={t('core.hireDay')} required />
              <Button
                label={day ? date(`${day}T00:00:00`, { weekday: 'short', day: 'numeric', month: 'long' }) : t('core.pickDay')}
                icon={<CalendarDays size={18} color={colors.text} />}
                variant="secondary"
                fullWidth
                onPress={() => setPicking(!picking)}
              />
              {picking ? (
                <MonthCalendar
                  value={day}
                  from={request?.createdAt ? isoDate(new Date(request.createdAt)) : undefined}
                  to={isoDate(new Date())}
                  onChange={(value) => {
                    setDay(value);
                    setPicking(false);
                  }}
                />
              ) : null}
            </View>
            {notice}
          </View>
        </BottomSheet>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  bar: { marginHorizontal: 12, borderRadius: radius.lg, padding: spacing.md, gap: spacing.xs },
  buttons: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.xs },
  form: { gap: spacing.md },
  day: { gap: spacing.xs },
});
