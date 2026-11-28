import { fromPaise, parseAmount, splitEvenly, sumBy, sumRupees, toPaise } from '../money';

describe('money', () => {
  it('sums without floating point drift', () => {
    expect(0.1 + 0.2).not.toBe(0.3);
    expect(sumRupees([0.1, 0.2])).toBe(0.3);
    expect(sumBy(Array.from({ length: 1000 }, () => ({ amount: 0.01 })), r => r.amount)).toBe(10);
  });

  it('converts between rupees and paise', () => {
    expect(toPaise(12.345)).toBe(1235);
    expect(toPaise('99.99')).toBe(9999);
    expect(toPaise(undefined)).toBe(0);
    expect(toPaise(NaN)).toBe(0);
    expect(fromPaise(1050)).toBe(10.5);
  });

  it('splits so shares add up exactly to the bill', () => {
    expect(splitEvenly(100, 3)).toEqual([33.34, 33.33, 33.33]);
    expect(sumRupees(splitEvenly(100, 3))).toBe(100);
    expect(splitEvenly(1, 4)).toEqual([0.25, 0.25, 0.25, 0.25]);
    expect(splitEvenly(0.05, 3)).toEqual([0.02, 0.02, 0.01]);
    expect(splitEvenly(50, 0)).toEqual([50]);
  });

  it('parses typed amounts', () => {
    expect(parseAmount('1,250.50')).toBe(1250.5);
    expect(parseAmount('₹ 300')).toBe(300);
    expect(parseAmount('12.5.0')).toBe(12.5);
    expect(parseAmount('abc')).toBe(0);
    expect(parseAmount('')).toBe(0);
    expect(parseAmount(undefined)).toBe(0);
    expect(parseAmount(45000)).toBe(45000);
    expect(parseAmount(-5)).toBe(0);
    expect(parseAmount('10.006')).toBe(10.01);
  });
});
