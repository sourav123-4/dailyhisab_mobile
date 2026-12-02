import { addMonths, depositInfo, fdValue, monthsBetween, rdValue } from '../depositMath';
import { FD_CATEGORY, RD_CATEGORY } from '../investmentEntry';
import type { Investment } from '../../types';

const base: Investment = { id: 'x', name: 'SBI FD', category: FD_CATEGORY, type: 'Lump Sum', monthlySip: 0, totalInvested: 100000, currentValue: 100000, platform: '', startDate: '2026-01-01', status: 'active' };

describe('deposit maths (quarterly compounding)', () => {
  it('FD: ₹1,00,000 at 7% for 1 year = ₹1,07,186', () => {
    expect(Math.round(fdValue(100000, 7, 12))).toBe(107186);
  });

  it('RD: ₹5,000 a month at 6.5% for 12 months ≈ ₹62,160 (post office tables)', () => {
    const v = rdValue(5000, 6.5, 12, 12);
    expect(v).toBeGreaterThan(62000);
    expect(v).toBeLessThan(62300);
  });

  it('counts months and adds months', () => {
    expect(monthsBetween('2026-01-01', '2026-07-01')).toBe(6);
    expect(addMonths('2026-01-31', 1)).toBe('2026-03-03');
    expect(addMonths('2026-12-02', 12)).toBe('2027-12-02');
  });
});

describe('depositInfo', () => {
  it('values an FD today and at maturity', () => {
    const info = depositInfo({ ...base, interestRate: 7, tenureMonths: 12 }, '2026-07-01')!;
    expect(info.valueToday).toBe(Math.round(fdValue(100000, 7, 6)));
    expect(info.maturityValue).toBe(107186);
    expect(info.maturityDate).toBe('2027-01-01');
    expect(info.interestToMaturity).toBe(7186);
    expect(info.matured).toBe(false);
  });

  it('stops growing at maturity', () => {
    const info = depositInfo({ ...base, interestRate: 7, tenureMonths: 12 }, '2028-01-01')!;
    expect(info.valueToday).toBe(107186);
    expect(info.matured).toBe(true);
  });

  it('values an RD from the deposits made so far', () => {
    const rd: Investment = { ...base, category: RD_CATEGORY, type: 'RD', monthlySip: 2000, totalInvested: 6000, interestRate: 6.7, tenureMonths: 24 };
    const info = depositInfo(rd, '2026-03-01')!;
    expect(info.valueToday).toBe(Math.round(rdValue(2000, 6.7, 3, 2)));
    expect(info.interestToMaturity).toBeGreaterThan(0);
  });

  it('is null without a rate or for other holdings', () => {
    expect(depositInfo(base, '2026-07-01')).toBeNull();
    expect(depositInfo({ ...base, category: 'Mutual Fund', interestRate: 7, tenureMonths: 12 }, '2026-07-01')).toBeNull();
  });
});
