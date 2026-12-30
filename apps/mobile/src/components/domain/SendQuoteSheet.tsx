import { zodResolver } from '@hookform/resolvers/zod';
import { useMutation } from '@tanstack/react-query';
import { useState } from 'react';
import { useForm } from 'react-hook-form';
import { StyleSheet, View } from 'react-native';
import { z } from 'zod';
import { CalendarDays } from '@/src/components/icons';
import { BottomSheet } from '@/src/components/ui/BottomSheet';
import { Button } from '@/src/components/ui/Button';
import { FieldLabel } from '@/src/components/ui/FieldLabel';
import { FormInput } from '@/src/components/ui/FormInput';
import { MonthCalendar } from '@/src/components/ui/MonthCalendar';
import { Notice } from '@/src/components/ui/Notice';
import { Text } from '@/src/components/ui/Typography';
import { useI18n } from '@/src/i18n';
import { requestsApi } from '@/src/services/api/endpoints/requests';
import { toApiError } from '@/src/services/api/errors';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';
import type { ServiceRequestItem } from '@/src/types/api';
import { isoDate } from '@/src/utils/format';
import { quoteFormSchema } from '@/src/utils/validation';

type Values = z.infer<typeof quoteFormSchema>;

/** The provider's written price. Used on the request page and inside the chat. */
export function SendQuoteSheet({
  request,
  visible,
  initial,
  onClose,
  onSent,
}: {
  request: ServiceRequestItem;
  visible: boolean;
  initial?: Partial<Values>;
  onClose: () => void;
  onSent: () => void;
}) {
  const { t, date } = useI18n();
  const { colors } = useTheme();
  // The client already said when and where; the provider only changes what is different.
  const asked = request.preferredDate?.slice(0, 10) ?? '';
  const empty = {
    requestId: request.id,
    price: '',
    place: request.locationNote?.trim().slice(0, 200) ?? '',
    estimatedDuration: '',
    description: '',
    materials: '',
  };
  const [day, setDay] = useState(asked >= isoDate(new Date()) ? asked : '');
  const [picking, setPicking] = useState(false);
  const {
    control,
    handleSubmit,
    reset,
    formState: { errors },
  } = useForm<Values>({ resolver: zodResolver(quoteFormSchema), defaultValues: { ...empty, ...initial } });
  const send = useMutation({
    mutationFn: (values: Values) =>
      requestsApi.createQuote({
        requestId: request.id,
        price: Number(values.price),
        currency: request.serviceOffering?.currency ?? undefined,
        proposedDate: day || undefined,
        place: values.place?.trim() || undefined,
        estimatedDuration: values.estimatedDuration || undefined,
        description: values.description || undefined,
        materials: values.materials || undefined,
      }),
    onSuccess: () => {
      reset(empty);
      onSent();
    },
  });

  return (
    <BottomSheet
      visible={visible}
      title={t('provider.requestDetail.quoteSheet')}
      onClose={onClose}
      footer={
        <Button
          label={t('provider.requestDetail.submitQuote')}
          onPress={handleSubmit((values) => send.mutate(values))}
          loading={send.isPending}
          fullWidth
        />
      }
    >
      <View style={styles.form}>
        <Text style={[typography.small, { color: colors.textMuted }]}>
          {t('provider.requestDetail.forRequest', { title: request.title })}
        </Text>
        {send.isError ? <Notice message={toApiError(send.error).message} tone="error" /> : null}
        <FormInput label={t('pricing.yourPrice')} control={control} name="price" error={errors.price?.message} keyboardType="numeric" required />
        <View style={styles.day}>
          <FieldLabel label={t('core.date')} optional />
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
              onChange={(value) => {
                setDay(value);
                setPicking(false);
              }}
            />
          ) : null}
        </View>
        <FormInput label={t('core.place')} control={control} name="place" error={errors.place?.message} placeholder={t('core.quotePlace')} maxLength={200} optional />
        <FormInput
          label={t('provider.services.durationLabel')}
          control={control}
          name="estimatedDuration"
          error={errors.estimatedDuration?.message}
          placeholder={t('provider.services.durationPlaceholder')}
          optional
        />
        <FormInput
          label={t('provider.requestDetail.included')}
          control={control}
          name="description"
          error={errors.description?.message}
          multiline
          numberOfLines={3}
          optional
        />
        <FormInput
          label={t('provider.requestDetail.materials')}
          control={control}
          name="materials"
          error={errors.materials?.message}
          multiline
          numberOfLines={2}
          optional
        />
      </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  form: { gap: spacing.md },
  day: { gap: spacing.xs },
});
