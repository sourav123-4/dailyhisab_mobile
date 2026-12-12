import { cardDues, catchUpCardBills, defaultBillDays, unpaidBillStart } from '../cardDues';
import { resolveCardEntries } from '../cardEntry';
import { summariseLedger } from '../ledger';
import type { CreditCard, Transaction } from '../../types';

const TODAY = '2026-12-12';
let n = 0;
const newId = () => `new${++n}`;
const tx = (id: string, date: string, amount: number, title: string, extra: Partial<Transaction> = {}): Transaction =>
  ({ id, date, amount, title, type: 'expense', category: 'Shopping', paymentMethod: 'UPI', ...extra }) as Transaction;
const card = (over: Partial<CreditCard>): CreditCard =>
  ({ id: 'c', name: 'Card', bank: '', limit: 0, statementDay: 1, dueDay: 20, currentOutstanding: 0, duesSince: '2026-12-11', ...over }) as CreditCard;
const deferred = (cards: CreditCard[], txs: Transaction[]) =>
  summariseLedger(txs, Object.fromEntries(cards.map(c => [c.id, c.duesSince!]))).allTime.cardDeferred;
const apply = (txs: Transaction[], changed: Transaction[]) => txs.map(t => changed.find(c => c.id === t.id) || t);

describe('bill periods', () => {
  it('uses the 19th for IDFC and the 15th for other cards, due on the 5th', () => {
    expect(defaultBillDays('IDFC')).toEqual({ statementDay: 19, dueDay: 5 });
    expect(defaultBillDays('HDFC')).toEqual({ statementDay: 15, dueDay: 5 });
  });

  it.each([
    ['2026-12-12', 15, 5, '2026-11-16'], // 15 Nov bill was due 5 Dec: spends from 16 Nov are unpaid
    ['2026-12-12', 19, 5, '2026-11-20'], // IDFC
    ['2026-12-03', 15, 5, '2026-10-16'], // 15 Nov bill not due till 5 Dec
    ['2026-12-05', 15, 5, '2026-10-16'], // due today: not yet passed
    ['2026-12-20', 15, 5, '2026-11-16'], // 15 Dec bill not due till 5 Jan
    ['2027-01-06', 15, 5, '2026-12-16'],
    ['2026-12-12', 1, 20, '2026-11-02'], // due later the same month
    ['2027-03-10', 31, 5, '2027-03-01'], // bill on the 31st in February is the 28th
  ])('on %s with bill day %i due %i the unpaid bill starts %s', (today, statementDay, dueDay, start) => {
    expect(unpaidBillStart({ statementDay, dueDay }, today)).toBe(start);
  });
});

describe('catching up earlier card spends', () => {
  it('counts a 2 Dec spend saved before the card existed (the reported bug)', () => {
    const idfc = card({ id: 'idfc', name: 'IDFC Credit Card', bank: 'IDFC' });
    const txs = [
      tx('dec2', '2026-12-02', 1500, 'shoes idfc credit card'),
      tx('dec11', '2026-12-11', 375, 'food idfc credit card', { linkedCreditCardId: 'idfc', paymentMethod: 'Credit Card' }),
      tx('nov18', '2026-11-18', 900, 'idfc credit card petrol'), // on the 19 Nov bill, already due
      tx('lunch', '2026-12-03', 200, 'lunch'),
    ];
    expect(cardDues(idfc, txs)).toBe(375);

    const r = catchUpCardBills([idfc], txs, TODAY, newId)!;
    const after = apply(txs, r.changed);
    const fixed = r.cards[0];
    expect(fixed).toMatchObject({ statementDay: 19, dueDay: 5, duesSince: '2026-11-20', billCycleSet: true, currentOutstanding: 0 });
    expect(r.changed.map(t => t.id)).toEqual(['dec2']);
    expect(cardDues(fixed, after)).toBe(1875);
    // Not cut from the bank until the bill is paid.
    expect(deferred(r.cards, after)).toBe(1875);
    expect(r.added).toEqual({ idfc: 1500 }); // the 375 already counted
  });

  it('keeps a card added with what the bank showed as due, but stops cutting earlier spends from the bank', () => {
    const hdfc = card({ id: 'hdfc', name: 'HDFC Millennia', bank: 'HDFC', statementDay: 15, dueDay: 5, currentOutstanding: 3000, duesSince: '2026-12-10' });
    const txs = [tx('a', '2026-12-03', 1000, 'amazon hdfc card', { paymentMethod: 'Credit Card' })];
    const r = catchUpCardBills([hdfc], txs, TODAY, newId)!;
    const after = apply(txs, r.changed);
    expect(cardDues(r.cards[0], after)).toBe(3000);
    expect(deferred(r.cards, after)).toBe(1000);
  });

  it('turns an earlier "card bill paid" entry into a bill payment', () => {
    const hdfc = card({ id: 'hdfc', name: 'HDFC Card', bank: 'HDFC' });
    const txs = [
      tx('spend', '2026-11-25', 5000, 'flight hdfc credit card'),
      tx('paid', '2026-12-04', 2000, 'paid hdfc card bill'),
    ];
    const r = catchUpCardBills([hdfc], txs, TODAY, newId)!;
    const after = apply(txs, r.changed);
    expect(after.find(t => t.id === 'paid')).toMatchObject({ type: 'transfer', cardPaymentFor: 'hdfc' });
    expect(cardDues(r.cards[0], after)).toBe(3000);
  });

  it('asks which card when there are several and the entry names none', () => {
    const cards = [card({ id: 'a', name: 'HDFC Card', bank: 'HDFC' }), card({ id: 'b', name: 'IDFC Card', bank: 'IDFC' })];
    const txs = [tx('x', '2026-12-05', 700, 'credit card groceries'), tx('debit', '2026-12-05', 300, 'debit card groceries')];
    const r = catchUpCardBills(cards, txs, TODAY, newId)!;
    expect(r.ask.map(a => a.id)).toEqual(['x']);
    expect(r.changed.find(t => t.id === 'debit')).toBeUndefined();
    expect(r.cards.every(c => c.billCycleSet)).toBe(true);
  });

  it('adds a card for an earlier spend on a bank with no card saved', () => {
    const txs = [tx('s', '2026-12-02', 1200, 'axis credit card swiggy')];
    const r = catchUpCardBills([card({ id: 'h', name: 'HDFC Card', bank: 'HDFC' })], txs, TODAY, newId)!;
    const axis = r.cards.find(c => c.bank === 'Axis')!;
    expect(axis).toMatchObject({ statementDay: 15, dueDay: 5, billCycleSet: true });
    expect(cardDues(axis, apply(txs, r.changed))).toBe(1200);
  });

  it('runs once: a second pass changes nothing', () => {
    const idfc = card({ id: 'idfc', name: 'IDFC Credit Card', bank: 'IDFC' });
    const txs = [tx('dec2', '2026-12-02', 1500, 'shoes idfc credit card')];
    const r = catchUpCardBills([idfc], txs, TODAY, newId)!;
    expect(catchUpCardBills(r.cards, apply(txs, r.changed), TODAY, newId)).toBeNull();
  });

  it('a bill date changed later counts again from the new date, without counting twice', () => {
    const idfc = card({ id: 'idfc', name: 'IDFC Credit Card', bank: 'IDFC' });
    const txs = [tx('dec2', '2026-12-02', 1500, 'shoes idfc credit card'), tx('nov17', '2026-11-17', 400, 'idfc credit card fuel')];
    const r1 = catchUpCardBills([idfc], txs, TODAY, newId)!;
    const after1 = apply(txs, r1.changed);
    const moved = { ...r1.cards[0], statementDay: 15, billCycleSet: false };
    const r2 = catchUpCardBills([moved], after1, TODAY, newId)!;
    expect(cardDues(r2.cards[0], apply(after1, r2.changed))).toBe(1900);
  });
});

describe('new entries', () => {
  it('a card added from a new entry counts back-dated spends of the unpaid bill', () => {
    const res = resolveCardEntries([tx('n', '2026-11-25', 800, 'sbi credit card shoes')], [], TODAY, newId);
    const sbi = res.created[0];
    expect(sbi).toMatchObject({ statementDay: 15, dueDay: 5, duesSince: '2026-11-16', billCycleSet: true });
    expect(cardDues(sbi, res.entries)).toBe(800);
  });

  it('a back-dated spend on a caught-up card counts', () => {
    const idfc = { ...card({ id: 'idfc', name: 'IDFC Credit Card', bank: 'IDFC' }), statementDay: 19, dueDay: 5, duesSince: '2026-11-20', billCycleSet: true };
    const res = resolveCardEntries([tx('b', '2026-11-28', 650, 'idfc credit card dinner')], [idfc], TODAY, newId);
    expect(cardDues(idfc, res.entries)).toBe(650);
  });
});
