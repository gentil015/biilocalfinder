import { useI18n } from '@/src/i18n';
import { CircleHelp, TriangleAlert } from '@/src/components/icons';
import { useEffect } from 'react';
import { AccessibilityInfo, Modal, Pressable, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { useTheme } from '@/src/theme/ThemeProvider';
import { radius, spacing, typography } from '@/src/theme/metrics';
import { elevation } from '@/src/theme/elevation';
import { Button } from './Button';

interface ConfirmDialogProps {
  visible: boolean;
  title: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
  destructive?: boolean;
  loading?: boolean;
  onConfirm: () => void;
  onCancel: () => void;
}

export function ConfirmDialog({
  visible,
  title,
  message,
  confirmLabel,
  cancelLabel,
  destructive = false,
  loading = false,
  onConfirm,
  onCancel,
}: ConfirmDialogProps) {
  const { t } = useI18n();
  const { colors } = useTheme();
  const reducedMotion = useReducedMotion();
  const confirmText = confirmLabel ?? t('common.confirm');
  const cancelText = cancelLabel ?? t('common.cancel');

  useEffect(() => {
    if (!visible) return;
    // Announce the dialog as one message; the buttons stay individually
    // focusable, so screen readers can still reach Confirm and Cancel.
    AccessibilityInfo.announceForAccessibility(`${title}. ${message}`);
  }, [visible, title, message]);

  return (
    <Modal
      visible={visible}
      transparent
      animationType={reducedMotion ? 'none' : 'fade'}
      presentationStyle="overFullScreen"
      onRequestClose={onCancel}
    >
      <View accessible={false} style={[styles.backdrop, { backgroundColor: colors.overlay }]}>
        <Pressable accessibilityRole="button" accessibilityLabel={t("ui.close-dialog")} style={styles.dismiss} onPress={onCancel} />
        <View accessibilityViewIsModal style={[styles.card, { backgroundColor: colors.surfaceElevated }, elevation.overlay]}>
          <View style={[styles.iconWrap, { backgroundColor: destructive ? colors.dangerSoft : colors.primarySoft }]}>
            {destructive ? <TriangleAlert size={22} color={colors.danger} /> : <CircleHelp size={22} color={colors.primary} />}
          </View>
          <Text accessibilityRole="header" style={[typography.h2, { color: colors.text }]}>{title}</Text>
          <Text style={[typography.body, { color: colors.textSecondary }]}>{message}</Text>
          <View style={styles.actions}>
            <Button label={cancelText} onPress={onCancel} variant="secondary" style={styles.action} />
            <Button
              label={confirmText}
              onPress={onConfirm}
              variant={destructive ? 'danger' : 'primary'}
              loading={loading}
              style={styles.action}
            />
          </View>
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'center',
    padding: spacing.xl,
  },
  dismiss: { position: 'absolute', inset: 0 },
  card: {
    borderRadius: radius.xl,
    padding: spacing.xl,
    gap: spacing.md,
  },
  iconWrap: {
    width: 44,
    height: 44,
    borderRadius: radius.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  actions: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginTop: spacing.sm },
  action: { flexGrow: 1, paddingHorizontal: spacing.md },
});
