import { Alert } from 'react-native';
import { Investment, Loan, SalaryRecord, Transaction } from '../../types';
import { groqChatViaProxy, isAiProxyAvailable } from '../../services/aiProxy';
import { detectInvestmentKind, isBoxWithdrawal, isSavingsBox } from '../../utils/investmentEntry';
import { resolveCardEntries } from '../../utils/cardEntry';
import { detectEmiPurchase, emiPlanFor } from '../../utils/emiEntry';
import { debtForRepayment, detectDebtAction, loanForEmi } from '../../utils/debtEntry';
import { normalizeDebtLine, normalizeInvestmentLine, normalizeLoanLine, normalizeSalaryLine, parseDebtLine, parseInvestmentLine, parseLoanLine, parseSalaryLine, quickLinePrompt, type QuickLineKind } from '../../utils/quickLine';
import { sumBy } from '../../utils/money';
import { uid, today, clampDay, money } from './helpers';
import type { Stage5 } from './hisab';
import { useForward } from './hisab';

export function useHisabLinking(h: Stage5) {
  const { addDebt, addInvestment, addLoan, addTransactions, confirmRecordRemoval, currentMonth, emiEffect, patch, recordHoldings, settleDebt, showToast, state, syncItemToCloud, takeFromBox } = h;
  const addSalaryRecord = useForward(h, 'addSalaryRecord');
  const creditSalary = useForward(h, 'creditSalary');
  /**
   * Credit card spends and bill payments among new entries: a spend is linked to its card (it adds
   * to the card's dues and is not cut from the balance); a bill payment becomes a transfer to the
   * card (cut from the balance). A card named by its bank but not saved yet is added. Entries whose
   * card is not clear are returned in `ask`, to choose the card after saving.
   */
  function applyCardEntries(entries: Transaction[]): { entries: Transaction[]; ask: { id: string; kind: 'spend' | 'payment'; title: string }[] } {
    const res = resolveCardEntries(entries, state.creditCards || [], today(), uid);
    if (res.created.length) patch(current => ({ creditCards: [...res.created, ...(current.creditCards || [])] }));
    const spends = res.entries.filter(tx => tx.linkedCreditCardId && tx.type !== 'income' && tx.type !== 'transfer');
    if (spends.length) {
      const names = [...new Set(spends.map(tx => res.cards.find(c => c.id === tx.linkedCreditCardId)?.name).filter(Boolean))].join(', ');
      setTimeout(() => showToast({
        title: 'Added to card dues',
        message: `${money(sumBy(spends, tx => tx.amount), state.currency)} on ${names}: not cut from your balance until you pay the bill${res.created.length ? ' (card added in Loans & EMIs)' : ''}.`,
        type: 'info',
        duration: 3500,
      }), 1800);
    }
    return { entries: res.entries, ask: res.ask };
  }

  /**
   * Salary typed or spoken in Quick add ("salary 52000 tcs") is linked to the month's salary record:
   * it credits the pending one, or adds a credited record, so the Salary page shows it too.
   */
  function applySalaryEntries(entries: Transaction[]): Transaction[] {
    const useNotes = entries.length === 1;
    const created: SalaryRecord[] = [];
    const credited = new Map<string, Transaction>();
    const out = entries.map(tx => {
      if (tx.type !== 'income' || tx.link) return tx;
      // The whole typed line when there is one (the title is a copy of part of it).
      const line = parseSalaryLine(useNotes ? tx.notes || tx.title : tx.title, today());
      if (!line) return tx;
      const month = (tx.date || today()).slice(0, 7);
      const pending = state.salary.find(r => r.monthYear === month && r.status === 'pending' && !credited.has(r.id));
      if (pending) {
        credited.set(pending.id, tx);
        return { ...tx, link: { kind: 'salary' as const, id: pending.id } };
      }
      const record: SalaryRecord = {
        id: uid(), monthYear: month, company: line.company, grossAmount: line.gross || tx.amount,
        deductions: line.gross ? Math.max(0, line.gross - tx.amount) : 0, netAmount: tx.amount, receivedDate: tx.date || today(), status: 'credited',
      };
      created.push(record);
      return { ...tx, link: { kind: 'salary' as const, id: record.id } };
    });
    if (created.length || credited.size) {
      patch(current => ({
        salary: [
          ...created,
          ...current.salary.map(r => {
            const tx = credited.get(r.id);
            return tx ? { ...r, status: 'credited' as const, receivedDate: tx.date || today(), netAmount: tx.amount } : r;
          }),
        ],
      }));
    }
    return out;
  }

  /** Adds EMI plans for things bought on EMI: nothing is cut now, each EMI paid later is. */
  function addEmiPlans(plans: Loan[]) {
    if (!plans.length) return;
    patch(current => ({ loans: [...plans, ...current.loans] }));
    const p = plans[0];
    showToast({
      title: 'Added to Loans & EMIs',
      message: plans.length > 1
        ? `${plans.length} EMI plans added. Nothing is cut from your balance now.`
        : p.monthlyEmi
          ? `${p.name}: ${money(p.monthlyEmi, state.currency)}/month for ${p.tenureMonths} months. Nothing is cut now; each EMI is cut when you pay it.`
          : `${p.name} (${money(p.totalPrincipal, state.currency)}): nothing is cut now. Set its monthly EMI in Loans & EMIs.`,
      type: 'success',
      duration: 3500,
    });
  }

  /**
   * Things bought on EMI in Quick add / voice ("phone 30000 on emi 12 months") become EMI plans
   * instead of entries that cut the balance. Returns the other entries.
   */
  function applyEmiPurchases(entries: Transaction[]): Transaction[] {
    const useNotes = entries.length === 1;
    const plans: Loan[] = [];
    const rest = entries.filter(tx => {
      if (tx.type === 'income' || tx.type === 'investment' || tx.type === 'transfer') return true;
      const purchase = detectEmiPurchase(useNotes ? `${tx.title} ${tx.notes || ''}` : tx.title);
      if (!purchase) return true;
      plans.push(emiPlanFor(tx, purchase, uid()));
      return false;
    });
    addEmiPlans(plans);
    return rest;
  }

  /** Asks which card an entry belongs to, then links it (spend) or points the payment at it. */
  function askWhichCard(items: { id: string; kind: 'spend' | 'payment'; title: string }[]) {
    const cards = (state.creditCards || []).slice(0, 3);
    const next = items[0];
    if (!next || !cards.length) return;
    Alert.alert(
      next.kind === 'payment' ? 'Which card did you pay?' : 'Which card was it?',
      `"${next.title}"`,
      [
        ...cards.map(card => ({
          text: card.bank ? `${card.bank} ${card.name}`.slice(0, 24) : card.name,
          onPress: () => {
            patch(current => ({
              transactions: current.transactions.map(tx => (tx.id !== next.id
                ? tx
                : next.kind === 'payment'
                  ? { ...tx, cardPaymentFor: card.id, title: `Card payment - ${card.name}` }
                  : { ...tx, linkedCreditCardId: card.id })),
            }));
            askWhichCard(items.slice(1));
          },
        })),
        { text: 'Skip', style: 'cancel' as const, onPress: () => askWhichCard(items.slice(1)) },
      ],
    );
  }

  /** EMI entries typed or spoken in Quick add reduce the loan they pay. */
  function recordEmiPayments(entries: Transaction[]) {
    // An EMI charged to a credit card is part of the card's dues, not a loan payment from the bank.
    const emis = entries.filter(tx => tx.type === 'emi' && !tx.linkedCreditCardId);
    if (!emis.length) return;
    const notes: string[] = [];
    const links = new Map<string, Transaction['link']>();
    let loans = state.loans;
    for (const tx of emis) {
      const loan = loanForEmi(tx, loans);
      if (!loan) continue;
      const { split, remaining, paidOff } = emiEffect(loan, tx.amount);
      loans = loans.map(l => (l.id === loan.id ? { ...l, remainingAmount: remaining, status: paidOff ? 'Paid Off' : 'Active' } : l));
      links.set(tx.id, { kind: 'loanEmi', id: loan.id, principal: split.principal });
      notes.push(`${loan.name}: ${money(split.principal, state.currency)} off the loan, ${money(remaining, state.currency)} left`);
    }
    if (!notes.length) return;
    patch(current => ({
      loans,
      transactions: current.transactions.map(t => (links.has(t.id) ? { ...t, link: links.get(t.id) } : t)),
    }));
    links.forEach((_, txId) => {
      const t = state.transactions.find(x => x.id === txId) || emis.find(x => x.id === txId);
      if (t) syncItemToCloud('transactions', { ...t, link: links.get(txId) });
    });
    setTimeout(() => showToast({ title: 'EMI recorded', message: notes.join(' · '), type: 'success', duration: 3000 }), 1700);
  }

  /**
   * Udhar in Quick add / voice ("lent 2000 to Rahul", "amit se 1000 udhar liya", "rahul returned
   * 500") becomes an udhar record or a repayment of the open one, which also makes the ledger entry.
   * Returns the entries that were not udhar.
   */
  function applyDebtActions(entries: Transaction[]): Transaction[] {
    const rest: Transaction[] = [];
    for (const tx of entries) {
      const act = detectDebtAction(tx.notes || tx.title) ?? detectDebtAction(tx.title);
      if (!act) {
        rest.push(tx);
        continue;
      }
      if (act.action === 'lent' || act.action === 'borrowed') {
        addDebt({ personName: act.person, type: act.action, amount: tx.amount });
        continue;
      }
      const open = debtForRepayment(act, state.debts);
      if (open) {
        settleDebt(open.id, tx.amount);
        continue;
      }
      rest.push(tx);
    }
    return rest;
  }

  /** Asks the AI to read one line into JSON; null when it is not available or does not answer. */
  async function aiJson(prompt: string): Promise<any | null> {
    const apiKey = (state.groqKey || '').trim();
    if (!apiKey && !isAiProxyAvailable()) return null;
    const body = {
      model: 'openai/gpt-oss-20b',
      reasoning_effort: 'low',
      messages: [{ role: 'user', content: prompt }],
      temperature: 0.1,
      max_tokens: 400,
      response_format: { type: 'json_object' },
    };
    const call = async () => {
      if (apiKey) {
        const res = await fetch('https://api.groq.com/openai/v1/chat/completions', {
          method: 'POST',
          headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
          body: JSON.stringify(body),
        });
        return res.ok ? res.json() : null;
      }
      const proxied = await groqChatViaProxy(body);
      return proxied.ok ? proxied.data : null;
    };
    try {
      const json = await Promise.race([call(), new Promise<null>(resolve => setTimeout(() => resolve(null), 12000))]);
      const content = json?.choices?.[0]?.message?.content;
      return content ? JSON.parse(content) : null;
    } catch {
      return null;
    }
  }

  const LINE_HINTS: Record<QuickLineKind, string> = {
    debt: 'Try: "lent 2000 to Rahul", "Amit se 1000 udhar liya", "Rahul returned 500".',
    loan: 'Try: "home loan 5 lakh SBI 8.5% 5 years", "paid SBI loan EMI 12000".',
    investment: 'Try: "FD 50000 SBI 7% 1 year", "SIP 5000 monthly Axis Bluechip", "old FD 1 lakh HDFC".',
    salary: 'Try: "salary 52000 TCS", "salary 60000 gross 52000 net November", "salary 45000 pending".',
  };

  /**
   * One typed line on a page, read on the phone first and by the AI when that fails, then saved
   * through the same actions as the page's form, so its money shows in Daily Hisab and the balance.
   */
  async function addFromLine(kind: QuickLineKind, text: string): Promise<string | null> {
    const line = text.trim();
    if (!line) return LINE_HINTS[kind];
    const local = kind === 'debt' ? parseDebtLine(line)
      : kind === 'loan' ? parseLoanLine(line)
      : kind === 'investment' ? parseInvestmentLine(line)
      : parseSalaryLine(line, today());
    let parsed: any = local;
    if (!parsed) {
      const json = await aiJson(quickLinePrompt(kind, line, today()));
      parsed = kind === 'debt' ? normalizeDebtLine(json)
        : kind === 'loan' ? normalizeLoanLine(json)
        : kind === 'investment' ? normalizeInvestmentLine(json)
        : normalizeSalaryLine(json);
    }
    if (!parsed) return `Couldn't read that. ${LINE_HINTS[kind]}`;

    if (kind === 'debt') {
      if (parsed.action === 'lent' || parsed.action === 'borrowed') {
        addDebt({ personName: parsed.person, type: parsed.action, amount: parsed.amount, interestRate: parsed.interestRate });
        return null;
      }
      const open = debtForRepayment({ action: parsed.action, person: parsed.person }, state.debts);
      if (!open) return `No open udhar with ${parsed.person} to ${parsed.action === 'got_back' ? 'get back' : 'repay'}.`;
      settleDebt(open.id, parsed.amount);
      return null;
    }
    if (kind === 'loan') {
      if (parsed.action === 'emi_paid') {
        const tx: Transaction = { id: uid(), date: today(), title: `EMI - ${parsed.name}`, amount: parsed.amount, category: 'EMI', type: 'emi', paymentMethod: 'Auto-Debit', notes: `${parsed.lender} ${line}` };
        if (!loanForEmi(tx, state.loans)) return 'Which loan was this EMI for? Name it as saved here (e.g. "paid SBI loan EMI 12000").';
        addTransactions([tx], `EMI of ${money(parsed.amount, state.currency)} recorded`);
        recordEmiPayments([tx]);
        return null;
      }
      addLoan({
        name: parsed.name,
        lender: parsed.lender,
        totalPrincipal: parsed.amount,
        remainingAmount: parsed.amount,
        monthlyEmi: parsed.monthlyEmi,
        interestRate: parsed.interestRate,
        emiDay: clampDay(Number(today().slice(8, 10))),
        ...(parsed.tenureMonths ? { tenureMonths: parsed.tenureMonths } : {}),
        creditToBalance: parsed.credit,
      });
      return null;
    }
    if (kind === 'investment' && isBoxWithdrawal(line)) {
      // "take 500 from home box": money out of a savings box, back into the balance.
      const boxes = state.investments.filter(isSavingsBox);
      if (!boxes.length) return 'No savings box yet. Add one first, e.g. "home savings box 5000".';
      const lower = line.toLowerCase();
      const box = boxes.find(b => b.name.toLowerCase().split(/\s+/).some(w => w.length > 2 && !['box', 'savings', 'saving'].includes(w) && lower.includes(w))) || boxes[0];
      const amount = Number((line.match(/(\d[\d,]*(?:\.\d+)?)/)?.[1] || '0').replace(/,/g, ''));
      if (!(amount > 0)) return 'How much? e.g. "take 500 from home box".';
      takeFromBox(box, amount);
      return null;
    }
    if (kind === 'investment') {
      const extras: Partial<Investment> = {
        ...(parsed.interestRate ? { interestRate: parsed.interestRate } : {}),
        ...(parsed.tenureMonths ? { tenureMonths: parsed.tenureMonths } : {}),
        ...(parsed.targetAmount ? { targetAmount: parsed.targetAmount } : {}),
      };
      if (parsed.alreadyOwned) {
        const k = detectInvestmentKind(parsed.name);
        addInvestment({
          name: parsed.name,
          category: k?.category,
          type: k?.type,
          totalInvested: parsed.amount,
          currentValue: parsed.amount,
          monthlySip: k?.monthly ? parsed.amount : 0,
          ...extras,
          deductNow: false,
        });
        return null;
      }
      const tx: Transaction = { id: uid(), date: today(), title: parsed.name, amount: parsed.amount, category: 'Investment', type: 'investment', paymentMethod: 'NetBanking', notes: line };
      addTransactions([tx], `${parsed.name}: ${money(parsed.amount, state.currency)} taken from your balance`);
      recordHoldings([tx], extras);
      return null;
    }
    const month = parsed.month || currentMonth || today().slice(0, 7);
    const pending = parsed.status === 'credited' ? state.salary.find(r => r.monthYear === month && r.status === 'pending') : undefined;
    if (pending) {
      creditSalary({ ...pending, netAmount: parsed.net });
      return null;
    }
    addSalaryRecord({
      monthYear: month,
      company: parsed.company,
      grossAmount: parsed.gross || parsed.net,
      deductions: parsed.gross ? Math.max(0, parsed.gross - parsed.net) : 0,
      netAmount: parsed.net,
      status: parsed.status,
    });
    return null;
  }

  function removeLoan(id: string) {
    const loan = state.loans.find(l => l.id === id);
    if (loan) confirmRecordRemoval('loan', 'loans', loan, loan.name);
  }


  return { applyCardEntries, applySalaryEntries, addEmiPlans, applyEmiPurchases, askWhichCard, recordEmiPayments, applyDebtActions, aiJson, LINE_HINTS, addFromLine, removeLoan };
}
