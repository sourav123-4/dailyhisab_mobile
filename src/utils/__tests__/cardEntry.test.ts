import { cardBankIn, detectCardEntry, resolveCardEntries } from '../cardEntry';
import type { CreditCard, Transaction } from '../../types';

const card = (id: string, name: string, bank: string): CreditCard => ({ id, name, bank, limit: 100000, statementDay: 1, dueDay: 20, currentOutstanding: 0 });
const hdfc = card('h', 'Millennia', 'HDFC');
const icici = card('i', 'Amazon Pay', 'ICICI');
const tx = (over: Partial<Transaction>): Transaction => ({ id: 't1', date: '2026-12-05', title: 'x', amount: 500, category: 'Food', type: 'expense', paymentMethod: 'UPI', ...over });

describe('detectCardEntry', () => {
  it('links a spend to the card named in it', () => {
    expect(detectCardEntry('500 swiggy hdfc card', [hdfc, icici])).toMatchObject({ kind: 'spend', cardId: 'h' });
    expect(detectCardEntry('1200 amazon on icici credit card', [hdfc, icici])).toMatchObject({ kind: 'spend', cardId: 'i' });
  });

  it('reads bill payments', () => {
    expect(detectCardEntry('paid 12000 hdfc card bill', [hdfc, icici])).toMatchObject({ kind: 'payment', cardId: 'h' });
    expect(detectCardEntry('credit card payment 5000 icici', [hdfc, icici])).toMatchObject({ kind: 'payment', cardId: 'i' });
    expect(detectCardEntry('paid hdfc credit card 8000', [hdfc, icici])).toMatchObject({ kind: 'payment', cardId: 'h' });
    expect(detectCardEntry('1098 idfc credit card bill payment', [])).toMatchObject({ kind: 'payment', cardId: null, bank: 'IDFC' });
  });

  it('uses the only card when none is named, and asks when there are several', () => {
    expect(detectCardEntry('300 petrol on credit card', [hdfc])).toMatchObject({ kind: 'spend', cardId: 'h' });
    expect(detectCardEntry('300 petrol on credit card', [hdfc, icici])).toMatchObject({ kind: 'spend', cardId: null });
  });

  it('works with no cards saved, reading the bank', () => {
    expect(detectCardEntry('352 grocery in indusland credit card', [])).toMatchObject({ kind: 'spend', cardId: null, bank: 'IndusInd' });
    expect(detectCardEntry('500 swiggy credit card', [])).toMatchObject({ kind: 'spend', cardId: null, bank: '' });
  });

  it('ignores debit cards, plain entries and a bare "card" with no bank', () => {
    expect(detectCardEntry('500 groceries debit card', [hdfc])).toBeNull();
    expect(detectCardEntry('500 groceries', [hdfc])).toBeNull();
    expect(detectCardEntry('200 birthday card', [])).toBeNull();
  });

  it('counts an entry already paid by credit card', () => {
    expect(detectCardEntry('245 zepto orders', [], true)).toMatchObject({ kind: 'spend' });
  });

  it('reads card issuers', () => {
    expect(cardBankIn('emi idfc')).toBe('IDFC');
    expect(cardBankIn('axis bill')).toBe('Axis');
    expect(cardBankIn('grocery indusind')).toBe('IndusInd');
    expect(cardBankIn('tea')).toBe('');
  });
});

describe('resolveCardEntries', () => {
  let n = 0;
  const newId = () => `new${++n}`;

  it('adds the card named by its bank and links the spend to it', () => {
    const res = resolveCardEntries([tx({ title: 'grocery in indusland credit card', amount: 352, paymentMethod: 'Credit Card' })], [], '2026-12-05', newId);
    expect(res.created).toHaveLength(1);
    expect(res.created[0]).toMatchObject({ name: 'IndusInd Credit Card', bank: 'IndusInd', statementDay: 15, dueDay: 5, duesSince: '2026-10-16' });
    expect(res.entries[0]).toMatchObject({ linkedCreditCardId: res.created[0].id, paymentMethod: 'Credit Card', type: 'expense' });
    expect(res.ask).toEqual([]);
  });

  it('turns a bill payment into a transfer to that card, even when typed as EMI', () => {
    const idfc = card('d', 'IDFC Credit Card', 'IDFC');
    const res = resolveCardEntries([tx({ title: 'idfc credit card bill payment', amount: 1068, type: 'emi', paymentMethod: 'Credit Card' })], [idfc], '2026-12-05', newId);
    expect(res.created).toEqual([]);
    expect(res.entries[0]).toMatchObject({ type: 'transfer', cardPaymentFor: 'd', category: 'Card Payment', paymentMethod: 'NetBanking' });
    expect(res.entries[0].linkedCreditCardId).toBeUndefined();
  });

  it('a new card counts from the start of the bill not due yet', () => {
    const res = resolveCardEntries([tx({ title: 'zepto', date: '2026-12-02', paymentMethod: 'Credit Card' })], [], '2026-12-05', newId);
    expect(res.created[0]).toMatchObject({ name: 'Credit Card', duesSince: '2026-10-16' });
  });

  it('asks when several cards fit, and leaves other entries alone', () => {
    const res = resolveCardEntries([tx({ title: 'petrol on credit card' }), tx({ id: 't2', title: 'tea' })], [hdfc, icici], '2026-12-05', newId);
    expect(res.ask).toEqual([{ id: 't1', kind: 'spend', title: 'petrol on credit card' }]);
    expect(res.entries[1]).toEqual(tx({ id: 't2', title: 'tea' }));
  });

  it('does not read a shared voice sentence into every entry', () => {
    const notes = '500 swiggy on hdfc card and 200 tea';
    const res = resolveCardEntries([tx({ title: 'Swiggy', notes, paymentMethod: 'Credit Card' }), tx({ id: 't2', title: 'Tea', notes })], [hdfc], '2026-12-05', newId);
    expect(res.entries[0].linkedCreditCardId).toBe('h');
    expect(res.entries[1].linkedCreditCardId).toBeUndefined();
  });
});
