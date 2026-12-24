import { fireEvent, render, screen } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ProviderMap } from '@/src/components/domain/ProviderMap';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

jest.mock('expo-router', () => ({ useRouter: () => ({ push: jest.fn() }) }));
jest.mock('expo-image', () => ({ Image: () => null }));

it('shows who a pin is, then opens that professional', async () => {
  const onOpen = jest.fn();
  const provider = { id: 'p1', businessName: 'Impera Plumbing', latitude: -1.95, longitude: 30.09 } as any;
  await render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity } } })}>
      <ThemeProvider>
        <I18nProvider>
          <ProviderMap
            providers={[provider, { ...provider, id: 'p2', businessName: 'No place', latitude: null }]}
            start={{ latitude: -1.94, longitude: 30.06 }}
            onOpen={onOpen}
          />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
  expect(screen.queryByText('No place')).toBeNull();
  expect(screen.queryByLabelText('No place')).toBeNull();
  await fireEvent.press(screen.getByRole('button', { name: 'Impera Plumbing' }));
  expect(onOpen).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByText('Impera Plumbing'));
  expect(onOpen).toHaveBeenCalledWith('p1');
});
