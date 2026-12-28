import { Component, type ErrorInfo, type ReactNode } from 'react';
import { router } from 'expo-router';
import { ScrollView, StyleSheet, View } from 'react-native';
import { Text } from '@/src/components/ui/Typography';
import { Button } from '@/src/components/ui/Button';
import type { AppColors } from '@/src/theme/colors';
import { useI18n } from '@/src/i18n';
import { reportFault } from '@/src/services/faults';
import { useTheme } from '@/src/theme/ThemeProvider';
import { spacing, typography } from '@/src/theme/metrics';

interface ErrorBoundaryContentProps {
  children: ReactNode;
  colors: AppColors;
  t: ReturnType<typeof useI18n>['t'];
}

interface State {
  error: Error | null;
}

export function AppErrorBoundary({ children }: { children: ReactNode }) {
  const { colors } = useTheme();
  const { t } = useI18n();
  return (
    <ErrorBoundaryContent colors={colors} t={t}>
      {children}
    </ErrorBoundaryContent>
  );
}

class ErrorBoundaryContent extends Component<ErrorBoundaryContentProps, State> {
  state: State = { error: null };

  static getDerivedStateFromError(error: Error): State {
    return { error };
  }

  componentDidCatch(error: Error, info: ErrorInfo): void {
    reportFault(error);
    console.warn('App error boundary:', error.message, info.componentStack);
  }

  render() {
    if (!this.state.error) return this.props.children;
    const { colors, t } = this.props;
    const detail = __DEV__
      ? `${this.state.error.message}\n\n${this.state.error.stack ?? ''}`
      : t('errors.generic');
    return (
      <View style={[styles.container, { backgroundColor: colors.background }]}>
        <Text style={[typography.h2, { color: colors.primary, textAlign: 'center' }]}>{t('errors.appProblem')}</Text>
        <ScrollView style={styles.detailScroll} contentContainerStyle={styles.detailContent}>
          <Text selectable style={[typography.small, { color: colors.textSecondary, textAlign: __DEV__ ? 'left' : 'center' }]}>
            {detail}
          </Text>
        </ScrollView>
        <Button
          label={t('errors.reloadApp')}
          onPress={() => {
            this.setState({ error: null });
            router.replace('/');
          }}
        />
      </View>
    );
  }
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    padding: spacing.xl,
    gap: spacing.lg,
  },
  detailScroll: { maxHeight: 320, width: '100%' },
  detailContent: { paddingBottom: spacing.sm },
});
