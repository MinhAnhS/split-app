import { describe, expect, it } from 'vitest';
import { amountToInput, formatMoney, formatPercent, parseMoney, parsePercent } from './money';

const plain = (s: string) => s.replace(/\u00a0/g, ' ');

describe('formatting', () => {
  it('shows amounts with a comma, dots for thousands and the symbol last', () => {
    expect(plain(formatMoney(3990, 'EUR'))).toBe('39,90 €');
    expect(plain(formatMoney(5, 'EUR'))).toBe('0,05 €');
    expect(plain(formatMoney(0, 'USD'))).toBe('0,00 $');
    expect(plain(formatMoney(123456789, 'GBP'))).toBe('1.234.567,89 £');
    expect(plain(formatMoney(-1000, 'EUR'))).toBe('-10,00 €');
  });
  it('shows dong without decimals', () => {
    expect(plain(formatMoney(1250000, 'VND'))).toBe('1.250.000 ₫');
  });
  it('shows percentages without needless zeros', () => {
    expect([1250, 10000, 1205, 0, 1000].map(formatPercent)).toEqual(['12,5', '100', '12,05', '0', '10']);
  });
});

describe('typing an amount', () => {
  it.each([
    ['39,90', 3990], ['39.90', 3990], ['39,9', 3990], ['39', 3900], [',5', 50], ['39,', 3900],
    ['1.234,50', 123450], ['1,234.50', 123450], ['1 234,50', 123450], ['1.234', 123400], ['1.234.567', 123456700],
  ])('reads %s', (text, cents) => expect(parseMoney(text, 'EUR')).toBe(cents));

  it.each(['', 'abc', '-5', '1,2,3', '12.34.56', '1,2345', '1.23.4,5', '99999999999999'])('rejects "%s"', (text) =>
    expect(parseMoney(text, 'EUR')).toBeNull());

  it('treats every separator as thousands for dong', () => {
    expect(parseMoney('1.250.000', 'VND')).toBe(1250000);
    expect(parseMoney('50,000', 'VND')).toBe(50000);
    expect(parseMoney('12,5', 'VND')).toBeNull();
  });
  it('reads back what it writes into the field', () => {
    for (const n of [1, 99, 3990, 123456789]) expect(parseMoney(amountToInput(n, 'EUR'), 'EUR')).toBe(n);
    expect(parsePercent('33,33')).toBe(3333);
  });
});
