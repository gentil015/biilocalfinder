import { fireEvent, render, screen, waitFor } from '@testing-library/react-native';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';

const mockUsage: { data?: { remainingServiceSlots: number | null } } = {};
jest.mock('@/src/hooks/queries', () => ({ useSubscriptionUsage: () => mockUsage }));
const mockCreate = jest.fn();
jest.mock('@/src/services/api/endpoints/provider', () => ({ providerApi: { createOffering: (...args: unknown[]) => mockCreate(...args) } }));
const plumbing = { id: 'c1', name: 'Plumbing', slug: 'home-services-plumbing' };
const film = { id: 'c2', name: 'Film making', slug: 'music-film-film-making' };
const mockServices: { id: string; name: string; slug?: string; categoryId: string; category: typeof plumbing }[] = [
  { id: 's9', name: 'Short films', categoryId: 'c2', category: film },
  { id: 's1', name: 'Leak fixing', categoryId: 'c1', category: plumbing },
  { id: 's2', name: 'Pipe repair', categoryId: 'c1', category: plumbing },
  { id: 's3', name: 'Toilet repair', categoryId: 'c1', category: plumbing },
];
jest.mock('@/src/services/api/endpoints/discovery', () => ({
  discoveryApi: {
    services: async () => mockServices,
    categoryAttributes: async (id: string) =>
      id === 'c1' ? [{ id: 'q1', name: 'Service Type', type: 'SELECT', isRequired: true, options: ['Residential', 'Commercial'] }] : [],
    searchServices: async ({ q }: { q: string }) => ({ items: q === 'umuplombiye' ? [mockServices[2]] : [] }),
  },
}));

import { AddServicesSheet } from '@/src/components/domain/AddServicesSheet';
import { I18nProvider } from '@/src/i18n';
import { ThemeProvider } from '@/src/theme/ThemeProvider';

const onDone = jest.fn();
const open = (taken: string[] = []) =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { gcTime: Infinity, retry: false } } })}>
      <ThemeProvider>
        <I18nProvider>
          <AddServicesSheet taken={taken} onSaved={jest.fn()} onDone={onDone} onClose={jest.fn()} />
        </I18nProvider>
      </ThemeProvider>
    </QueryClientProvider>,
  );
const press = async (label: string | RegExp) => fireEvent.press(await screen.findByLabelText(label));

beforeEach(() => {
  jest.clearAllMocks();
  mockServices.splice(4);
  mockUsage.data = { remainingServiceSlots: 3 };
  mockCreate.mockResolvedValue({});
});

it('adds several services at once and asks the question of the trade once', async () => {
  await open();
  await press('Plumbing');
  await press('Leak fixing');
  await press('Pipe repair');
  await fireEvent.changeText(screen.getAllByLabelText(/price for Leak fixing/).at(-1)!, '5 000');
  await press('Add (2)');
  expect(screen.getAllByText(/Service Type/).length).toBeGreaterThan(1);
  expect(mockCreate).not.toHaveBeenCalled();
  await press('Residential');
  await press('Add (2)');
  await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
  expect(mockCreate.mock.calls.map(([dto]) => dto)).toEqual([
    { serviceId: 's1', pricingMode: 'STARTING_FROM', basePrice: 5000, attributeValues: { q1: 'Residential' } },
    { serviceId: 's2', pricingMode: 'DISCUSS', basePrice: undefined, attributeValues: { q1: 'Residential' } },
  ]);
});

it('does not add a service twice after a lost connection', async () => {
  await open();
  await press('Plumbing');
  await press('Leak fixing');
  await press('Pipe repair');
  await press('Residential');
  mockCreate.mockResolvedValueOnce({}).mockRejectedValueOnce(new TypeError('Network request failed'));
  await press('Add (2)');
  await waitFor(() => expect(mockCreate).toHaveBeenCalledTimes(2));
  expect(onDone).not.toHaveBeenCalled();
  await waitFor(() => expect(screen.getByLabelText('Add (2)')).toBeEnabled());
  await press('Add (2)');
  await waitFor(() => expect(onDone).toHaveBeenCalled());
  expect(mockCreate.mock.calls.map(([dto]) => dto.serviceId)).toEqual(['s1', 's2', 's2']);
});

it('stops at the limit of the plan and at services they already have', async () => {
  mockUsage.data = { remainingServiceSlots: 1 };
  await open(['s1']);
  await press('Plumbing');
  expect(await screen.findByLabelText('Leak fixing')).toBeDisabled();
  await press('Pipe repair');
  expect(screen.getByLabelText('Toilet repair')).toBeDisabled();
  expect(screen.getByText(/New services your plan allows: 1/)).toBeTruthy();
});

it('finds a service by a Kinyarwanda word, and shows home trades first', async () => {
  await open();
  await screen.findByLabelText('Plumbing');
  expect(screen.getAllByLabelText(/^(Plumbing|Film making)$/).map((item) => item.props.accessibilityLabel)).toEqual(['Plumbing', 'Film making']);
  await fireEvent.changeText(screen.getByPlaceholderText(/plumber/), 'umuplombiye');
  expect(await screen.findByLabelText('Pipe repair')).toBeTruthy();
  expect(screen.queryByLabelText('Leak fixing')).toBeNull();
});

describe('with a general service for the trade', () => {
  beforeEach(() => void mockServices.push({ id: 'g1', name: 'Plumbing (general)', slug: 'general', categoryId: 'c1', category: plumbing }));

  it('needs one tap, and asks no question or price', async () => {
    await open();
    await press('Plumbing');
    expect(screen.getByText('This is enough to start. You can choose exact services later.')).toBeTruthy();
    expect(screen.queryByText(/Service Type/)).toBeNull();
    // The pictures are gone until someone asks for them.
    expect(screen.queryByLabelText('Film making')).toBeNull();
    await press('Add other work');
    expect(screen.getByLabelText('Film making')).toBeTruthy();
    await press('Add (1)');
    await waitFor(() => expect(onDone).toHaveBeenCalledWith(false));
    expect(mockCreate.mock.calls).toEqual([[{ serviceId: 'g1', pricingMode: 'DISCUSS', basePrice: undefined, attributeValues: {} }]]);
  });

  it('lets an exact service take its place, also on a full plan', async () => {
    mockUsage.data = { remainingServiceSlots: 1 };
    await open();
    await press('Plumbing');
    await press('Choose exact services now: Plumbing');
    expect(screen.queryByLabelText('Plumbing (general)')).toBeNull();
    await press('Leak fixing');
    await press('Residential');
    await press('Add (1)');
    await waitFor(() => expect(onDone).toHaveBeenCalled());
    expect(mockCreate.mock.calls.map(([dto]) => dto.serviceId)).toEqual(['s1']);
  });

  it('opens the exact services for someone who has the trade already', async () => {
    await open(['g1']);
    await press('Plumbing');
    expect(await screen.findByLabelText('Leak fixing')).toBeTruthy();
  });
});
