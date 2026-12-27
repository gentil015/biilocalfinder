import { render, screen } from '@testing-library/react-native';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';
import { AvailabilityBadge, AvailabilityDetails } from '@/src/components/ui/Badges';
import { normalizeAvailability } from '@/src/services/api/normalizers';

const show = (source: object) => {
  const availability = normalizeAvailability(source);
  return render(
    <ThemeProvider>
      <I18nProvider>
        <AvailabilityBadge status="AVAILABLE" availability={availability} />
        <AvailabilityDetails availability={availability} />
      </I18nProvider>
    </ThemeProvider>,
  );
};

describe('availability on a provider card', () => {
  it('asks the client to ask when no hours were shared', async () => {
    await show({ hoursShared: false, nextAvailableDate: null, nextAvailableLabel: 'Ask when they are free' });
    expect(screen.getByText('Available')).toBeTruthy();
    expect(screen.getByText('Ask when they are free')).toBeTruthy();
  });

  it('never says available next to closed', async () => {
    await show({ hoursShared: true, nextAvailableDate: null, nextAvailableLabel: 'Not currently available' });
    expect(screen.getByText('Unavailable')).toBeTruthy();
    expect(screen.queryByText('Available')).toBeNull();
  });

  it('shows the hours of today', async () => {
    await show({ hoursShared: true, availableToday: true, nextAvailableDate: '2026-12-27', todayHours: { startTime: '08:00', endTime: '18:00' } });
    expect(screen.getByText('Available today · 08:00–18:00')).toBeTruthy();
  });
});
