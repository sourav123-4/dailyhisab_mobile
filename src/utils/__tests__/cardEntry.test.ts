import { detectCardEntry } from '../cardEntry';
import type { CreditCard } from '../../types';

const card = (id: string, name: string, bank: string): CreditCard => ({ id, name, bank, limit: 100000, statementDay: 1, dueDay: 20, currentOutstanding: 0 });
const hdfc = card('h', 'Millennia', 'HDFC');
const icici = card('i', 'Amazon Pay', 'ICICI');

describe('detectCardEntry', () => {
  it('links a spend to the card named in it', () => {
    expect(detectCardEntry('500 swiggy hdfc card', [hdfc, icici])).toEqual({ kind: 'spend', cardId: 'h' });
    expect(detectCardEntry('1200 amazon on icici credit card', [hdfc, icici])).toEqual({ kind: 'spend', cardId: 'i' });
  });

  it('reads bill payments', () => {
    expect(detectCardEntry('paid 12000 hdfc card bill', [hdfc, icici])).toEqual({ kind: 'payment', cardId: 'h' });
    expect(detectCardEntry('credit card payment 5000 icici', [hdfc, icici])).toEqual({ kind: 'payment', cardId: 'i' });
    expect(detectCardEntry('paid hdfc credit card 8000', [hdfc, icici])).toEqual({ kind: 'payment', cardId: 'h' });
  });

  it('uses the only card when none is named, and asks when there are several', () => {
    expect(detectCardEntry('300 petrol on credit card', [hdfc])).toEqual({ kind: 'spend', cardId: 'h' });
    expect(detectCardEntry('300 petrol on credit card', [hdfc, icici])).toEqual({ kind: 'spend', cardId: null });
  });

  it('ignores debit cards, plain entries and having no cards', () => {
    expect(detectCardEntry('500 groceries debit card', [hdfc])).toBeNull();
    expect(detectCardEntry('500 groceries', [hdfc])).toBeNull();
    expect(detectCardEntry('500 swiggy credit card', [])).toBeNull();
  });
});
