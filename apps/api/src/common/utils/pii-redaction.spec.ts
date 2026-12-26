import { redactPII } from './pii-redaction';

describe('redactPII', () => {
  it.each([
    'budget 250000 RWF',
    'my budget is 250000',
    '1 500 000 RWF',
    'RWF 300000',
    '100000 - 250000 RWF',
    'between 100000 and 250000 RWF',
    'mfite amafaranga 150000',
  ])('keeps the price in "%s"', (text) => {
    expect(redactPII(text)).toBe(text);
  });

  it.each([
    ['call 0788123456', 'call [phone]'],
    ['call +250 788 123 456', 'call [phone]'],
    ['budget 0788123456', 'budget [phone]'],
    ['budget 250788123456', 'budget [phone]'],
    ['id 11998800', 'id [number]'],
    ['a@b.com', '[email]'],
  ])('still removes identifiers: %s', (text, expected) => {
    expect(redactPII(text)).toBe(expected);
  });
});
