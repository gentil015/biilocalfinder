import { requestStage } from '@/src/utils/request-stage';
import { normalizeServiceRequest } from '@/src/services/api/normalizers';

const request = (fields: Record<string, unknown>) => ({ status: 'OPEN', quotes: [], booking: null, ...fields }) as never;

describe('requestStage', () => {
  it.each([
    ['a fresh request', {}, 'new'],
    ['an offer waiting for an answer', { status: 'QUOTED', quotes: [{ status: 'PENDING' }] }, 'offered'],
    ['an accepted offer', { status: 'ACCEPTED', quotes: [{ status: 'ACCEPTED' }] }, 'agreed'],
    ['a booked job', { status: 'BOOKED', booking: { status: 'CONFIRMED' } }, 'agreed'],
    ['a finished job', { status: 'BOOKED', booking: { status: 'COMPLETED' } }, 'past'],
    ['a cancelled request', { status: 'CANCELLED' }, 'past'],
  ])('puts %s in the right place', (_name, fields, stage) => {
    expect(requestStage(request(fields))).toBe(stage);
  });
});

it('reads the client name the API nests under user', () => {
  const normalized = normalizeServiceRequest({ client: { id: 'c1', user: { firstName: 'Aline', lastName: 'M' } } });
  expect(normalized.client).toMatchObject({ id: 'c1', firstName: 'Aline', lastName: 'M' });
});
