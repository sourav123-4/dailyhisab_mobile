import { normalizeDebtLine, normalizeInvestmentLine, normalizeLoanLine, normalizeSalaryLine, numbersIn, parseDebtLine, parseInvestmentLine, parseLoanLine, parseSalaryLine } from '../quickLine';

describe('numbersIn', () => {
  it('reads lakh/k amounts, rates, tenures and monthly amounts', () => {
    expect(numbersIn('home loan 5 lakh sbi 8.5% 5 years emi 10000')).toEqual([
      { value: 500000, role: 'plain' },
      { value: 8.5, role: 'rate' },
      { value: 60, role: 'months' },
      { value: 10000, role: 'monthly' },
    ]);
    expect(numbersIn('sip 5k per month')).toEqual([{ value: 5000, role: 'monthly' }]);
  });
});

describe('parseDebtLine', () => {
  it('reads udhar in English, Hindi and Bengali', () => {
    expect(parseDebtLine('lent 2000 to rahul 2%')).toEqual({ action: 'lent', person: 'Rahul', amount: 2000, interestRate: 2 });
    expect(parseDebtLine('amit se 1000 udhar liya')).toEqual({ action: 'borrowed', person: 'Amit', amount: 1000 });
    expect(parseDebtLine('rahul returned 500')).toEqual({ action: 'got_back', person: 'Rahul', amount: 500 });
    expect(parseDebtLine('500 tea')).toBeNull();
  });
});

describe('parseLoanLine', () => {
  it('reads a new loan, working out the EMI from rate and tenure', () => {
    const l = parseLoanLine('home loan 5 lakh sbi 8.5% 5 years');
    expect(l).toMatchObject({ action: 'new', name: 'Home Loan', lender: 'SBI', amount: 500000, interestRate: 8.5, tenureMonths: 60, credit: false });
    expect((l as any).monthlyEmi).toBeGreaterThan(10200);
    expect((l as any).monthlyEmi).toBeLessThan(10300);
  });

  it('reads EMI, a personal loan into the account, and a no-interest plan', () => {
    expect(parseLoanLine('personal loan 200000 bajaj emi 9500 credited to account')).toMatchObject({ name: 'Personal Loan', lender: 'Bajaj Finance', amount: 200000, monthlyEmi: 9500, credit: true });
    expect(parseLoanLine('bike loan 60000 12 months')).toMatchObject({ amount: 60000, monthlyEmi: 5000, tenureMonths: 12 });
  });

  it('reads an EMI paid', () => {
    expect(parseLoanLine('paid sbi loan emi 12000')).toMatchObject({ action: 'emi_paid', lender: 'SBI', amount: 12000 });
  });

  it('needs the word loan or emi', () => {
    expect(parseLoanLine('5000 groceries')).toBeNull();
  });
});

describe('parseInvestmentLine', () => {
  it('reads FD with rate and tenure, SIP monthly, and holdings bought earlier', () => {
    expect(parseInvestmentLine('fd 50000 sbi 7% 1 year')).toEqual({ kind: 'FD', name: 'SBI FD', amount: 50000, interestRate: 7, tenureMonths: 12, alreadyOwned: false });
    expect(parseInvestmentLine('sip 5000 monthly axis bluechip')).toMatchObject({ kind: 'SIP', amount: 5000, alreadyOwned: false });
    expect(parseInvestmentLine('old fd 1 lakh hdfc')).toMatchObject({ kind: 'FD', amount: 100000, alreadyOwned: true });
    expect(parseInvestmentLine('5000 groceries')).toBeNull();
  });
});

describe('parseSalaryLine', () => {
  const today = '2026-12-05';
  it('reads amount, company, month and pending', () => {
    expect(parseSalaryLine('salary 52298 tcs', today)).toEqual({ company: 'TCS', net: 52298, status: 'credited' });
    expect(parseSalaryLine('infosys salary 60000 gross 52000 net november', today)).toEqual({ company: 'Infosys', net: 52000, gross: 60000, month: '2026-11', status: 'credited' });
    expect(parseSalaryLine('salary 45k pending', today)).toEqual({ company: 'Salary', net: 45000, status: 'pending' });
    expect(parseSalaryLine('500 tea', today)).toBeNull();
  });
});

describe('AI results', () => {
  it('are checked into the same shapes', () => {
    expect(normalizeDebtLine({ action: 'lent', person: 'rahul das', amount: '2,000' })).toEqual({ action: 'lent', person: 'Rahul Das', amount: 2000 });
    expect(normalizeDebtLine({ action: 'gift', person: 'x', amount: 1 })).toBeNull();
    expect(normalizeLoanLine({ action: 'new', name: 'Car Loan', lender: 'HDFC', amount: 600000, interestRate: 9, tenureMonths: 60 })).toMatchObject({ action: 'new', amount: 600000, tenureMonths: 60 });
    expect(normalizeInvestmentLine({ kind: 'fd', name: 'Post Office', amount: 10000 })).toMatchObject({ kind: 'FD', name: 'Post Office FD' });
    expect(normalizeSalaryLine({ company: '', netAmount: 52000, month: '2026-11', status: 'pending' })).toEqual({ company: 'Salary', net: 52000, month: '2026-11', status: 'pending' });
    expect(normalizeSalaryLine({})).toBeNull();
  });
});
