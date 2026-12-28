import { useI18n } from '@/src/i18n';
import { Stack } from 'expo-router';
import { useRoleGuard } from '@/src/hooks/useRoleGuard';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';

export default function CustomerLayout() {
  const { t } = useI18n();
  const { ready } = useRoleGuard(['CLIENT', 'PROVIDER'], { guests: true });
  const reducedMotion = useReducedMotion();
  if (!ready) return <RoleGuardLoading label={t("ui.loading-your-marketplace")} />;
  return <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade' }} />;
}
