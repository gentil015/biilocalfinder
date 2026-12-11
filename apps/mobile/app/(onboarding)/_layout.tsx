import { useI18n } from '@/src/i18n';
import { Stack } from 'expo-router';
import { RoleGuardLoading } from '@/src/components/layout/RoleGuardLoading';
import { useGuestGuard } from '@/src/hooks/useRoleGuard';
import { useReducedMotion } from '@/src/hooks/useReducedMotion';

export default function OnboardingLayout() {
  const { t } = useI18n();
  const { ready } = useGuestGuard();
  const reducedMotion = useReducedMotion();
  if (!ready) return <RoleGuardLoading label={t("ui.opening-your-workspace")} />;
  return <Stack screenOptions={{ headerShown: false, animation: reducedMotion ? 'none' : 'fade' }} />;
}
