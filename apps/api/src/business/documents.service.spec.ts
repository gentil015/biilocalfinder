import { DocumentsService } from './documents.service';

it.each([
  [undefined, false],
  ['CANCELLED', false],
  ['ACCEPTED', true],
])('prints the number of the provider on an offer only after a yes (booking %s)', async (status, shown) => {
  const quote = { providerId: 'p1', booking: status && { status } };
  const documents = Object.create(DocumentsService.prototype);
  const start = jest.fn().mockRejectedValue(new Error('stop'));
  Object.assign(documents, {
    prisma: { quote: { findUnique: async () => ({ requestId: 'r1' }), findUniqueOrThrow: async () => quote } },
    quotes: { findForRequest: async () => [{ id: 'q1' }] },
    start,
  });
  await expect(documents.quotePdf('q1', 'u1')).rejects.toThrow('stop');
  expect(start.mock.calls[0][5]).toBe(shown);
});
