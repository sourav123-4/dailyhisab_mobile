import { detectInvestmentKind, holdingChangeForEntry, holdingName, FD_CATEGORY, RD_CATEGORY } from '../investmentEntry';
import type { Investment } from '../../types';

const tx = (title: string, amount: number) => ({ title, amount, notes: title, type: 'investment' as const, date: '2026-12-02' });
const inv = (over: Partial<Investment>): Investment => ({
  id: 'i1', name: 'RD', category: RD_CATEGORY, type: 'RD', monthlySip: 2000, totalInvested: 6000, currentValue: 6000, platform: '', startDate: '2026-09-02', status: 'active', ...over,
});

describe('detectInvestmentKind', () => {
  it('finds FD, RD, SIP, PPF and gold, not inside other words', () => {
    expect(detectInvestmentKind('50000 FD in SBI')?.kind).toBe('FD');
    expect(detectInvestmentKind('fixed deposit 1 lakh')?.kind).toBe('FD');
    expect(detectInvestmentKind('2000 rd')?.kind).toBe('RD');
    expect(detectInvestmentKind('recurring deposit post office')?.kind).toBe('RD');
    expect(detectInvestmentKind('3000 sip axis')?.kind).toBe('SIP');
    expect(detectInvestmentKind('ppf 1500')?.kind).toBe('PPF');
    expect(detectInvestmentKind('400 food delivery')).toBeNull();
    expect(detectInvestmentKind('3rd floor rent')).toBeNull();
  });
});

describe('holdingName', () => {
  it('names the holding from the entry', () => {
    expect(holdingName('50000 fd in sbi', 'FD')).toBe('SBI FD');
    expect(holdingName('2000 rd', 'RD')).toBe('Recurring Deposit');
    expect(holdingName('3000 sip axis bluechip', 'SIP')).toBe('AXIS Bluechip SIP');
  });
});

describe('holdingChangeForEntry', () => {
  it('creates a new FD holding for an FD entry', () => {
    const r = holdingChangeForEntry(tx('50000 FD SBI', 50000), []);
    expect(r).toEqual({ create: expect.objectContaining({ name: 'SBI FD', category: FD_CATEGORY, totalInvested: 50000, monthlySip: 0 }) });
  });

  it('adds an RD deposit to the existing RD', () => {
    expect(holdingChangeForEntry(tx('2000 rd', 2000), [inv({})])).toEqual({ addToId: 'i1', amount: 2000 });
  });

  it('creates an RD with that monthly deposit when there is none', () => {
    const r = holdingChangeForEntry(tx('2000 rd post office', 2000), []);
    expect(r).toEqual({ create: expect.objectContaining({ category: RD_CATEGORY, monthlySip: 2000, lastPaidMonth: '2026-12' }) });
  });

  it('adds a SIP instalment to the matching fund by name', () => {
    const funds = [inv({ id: 'a', name: 'Axis Bluechip SIP', category: 'Mutual Fund', type: 'SIP' }), inv({ id: 'b', name: 'Parag Parikh SIP', category: 'Mutual Fund', type: 'SIP' })];
    expect(holdingChangeForEntry(tx('3000 sip axis', 3000), funds)).toEqual({ addToId: 'a', amount: 3000 });
  });

  it('a second FD in the same bank is a new deposit', () => {
    const r = holdingChangeForEntry(tx('20000 fd sbi', 20000), [inv({ id: 'f', name: 'SBI FD', category: FD_CATEGORY, type: 'Lump Sum', monthlySip: 0 })]);
    expect('create' in (r as object)).toBe(true);
  });

  it('ignores entries that are not investments', () => {
    expect(holdingChangeForEntry(tx('500 groceries', 500), [])).toBeNull();
  });
});
