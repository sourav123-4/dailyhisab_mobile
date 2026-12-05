import { detectEmiPurchase, emiPlanFor, emiPurchaseName } from '../emiEntry';

describe('detectEmiPurchase', () => {
  it('reads things bought on EMI, in English, Hindi and Bengali', () => {
    expect(detectEmiPurchase('phone 30000 on emi')).toEqual({});
    expect(detectEmiPurchase('laptop 60000 no cost emi 6 months')).toEqual({ tenureMonths: 6 });
    expect(detectEmiPurchase('tv 40000 emi te kinlam')).toEqual({});
    expect(detectEmiPurchase('fridge 25000 emi pe liya 12 mahine')).toEqual({ tenureMonths: 12 });
    expect(detectEmiPurchase('bought ac 35000 emi')).toEqual({});
    expect(detectEmiPurchase('phone emi 12 months')).toEqual({ tenureMonths: 12 });
  });

  it('a monthly EMI payment is not a purchase', () => {
    expect(detectEmiPurchase('414 axis bank emi paid')).toBeNull();
    expect(detectEmiPurchase('Emi Idfc')).toBeNull();
    expect(detectEmiPurchase('emi debited 5644 cred')).toBeNull();
    expect(detectEmiPurchase('idfc emi 2369')).toBeNull();
    expect(detectEmiPurchase('phone 30000')).toBeNull();
  });
});

describe('emiPlanFor', () => {
  it('makes an EMI plan: no interest, EMI = amount ÷ months, nothing paid yet', () => {
    const loan = emiPlanFor({ title: 'phone emi 12 months', notes: 'phone 30000 on hdfc card emi 12 months', amount: 30000, date: '2026-12-05' }, { tenureMonths: 12 }, 'L1');
    expect(loan).toMatchObject({
      id: 'L1', name: 'Phone', lender: 'HDFC', totalPrincipal: 30000, remainingAmount: 30000,
      monthlyEmi: 2500, interestRate: 0, emiDay: 5, status: 'Active', tenureMonths: 12, startDate: '2026-12-05',
    });
  });

  it('without months the EMI is left to set', () => {
    expect(emiPlanFor({ title: 'Laptop', amount: 60000, date: '2026-12-30' }, {}, 'L2')).toMatchObject({ monthlyEmi: 0, emiDay: 28 });
  });

  it('names the plan after the thing bought', () => {
    expect(emiPurchaseName('tv emi te kinlam')).toBe('Tv');
    expect(emiPurchaseName('new phone on no cost emi')).toBe('New Phone');
    expect(emiPurchaseName('emi')).toBe('EMI purchase');
  });
});
