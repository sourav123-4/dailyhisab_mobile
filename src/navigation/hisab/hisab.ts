import { useMemo } from 'react';
import type { Loan, SalaryRecord, Tab, Transaction } from '../../types';
import type { useHisabCore } from './core';
import type { useHisabCloud } from './cloud';
import type { useHisabDerived } from './derived';
import type { useHisabEntries } from './entries';
import type { useHisabRecords } from './records';
import type { useHisabLinking } from './linking';
import type { useHisabPlanner } from './planner';
import type { useHisabAuth } from './auth';
import type { useHisabEffects } from './effects';

type CardAsk = { id: string; kind: 'spend' | 'payment'; title: string };

/**
 * Functions one part calls before the part that defines them has run. Typed here by hand so the
 * parts' types do not depend on each other in a circle.
 */
export type Late = {
  applyBoxWithdrawals: (entries: Transaction[]) => Transaction[];
  applyCardEntries: (entries: Transaction[]) => { entries: Transaction[]; ask: CardAsk[] };
  applyDebtActions: (entries: Transaction[]) => Transaction[];
  applyEmiPurchases: (entries: Transaction[]) => Transaction[];
  applySalaryEntries: (entries: Transaction[]) => Transaction[];
  askWhichCard: (items: CardAsk[]) => void;
  recordEmiPayments: (entries: Transaction[]) => void;
  addEmiPlans: (plans: Loan[]) => void;
  addSalaryRecord: (input: Omit<SalaryRecord, 'id' | 'receivedDate'>) => void;
  creditSalary: (record: SalaryRecord) => void;
  openTab: (tab: Tab) => void;
};

export type Stage1 = Late & ReturnType<typeof useHisabCore>;
export type Stage2 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud>;
export type Stage3 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived>;
export type Stage4 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived> & ReturnType<typeof useHisabEntries>;
export type Stage5 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived> & ReturnType<typeof useHisabEntries> & ReturnType<typeof useHisabRecords>;
export type Stage6 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived> & ReturnType<typeof useHisabEntries> & ReturnType<typeof useHisabRecords> & ReturnType<typeof useHisabLinking>;
export type Stage7 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived> & ReturnType<typeof useHisabEntries> & ReturnType<typeof useHisabRecords> & ReturnType<typeof useHisabLinking> & ReturnType<typeof useHisabPlanner>;
export type Stage8 = Late & ReturnType<typeof useHisabCore> & ReturnType<typeof useHisabCloud> & ReturnType<typeof useHisabDerived> & ReturnType<typeof useHisabEntries> & ReturnType<typeof useHisabRecords> & ReturnType<typeof useHisabLinking> & ReturnType<typeof useHisabPlanner> & ReturnType<typeof useHisabAuth>;

/** Everything the provider's parts share, filled in order as each part runs. */
export type Hisab = Late &
  ReturnType<typeof useHisabCore> &
  ReturnType<typeof useHisabCloud> &
  ReturnType<typeof useHisabDerived> &
  ReturnType<typeof useHisabEntries> &
  ReturnType<typeof useHisabRecords> &
  ReturnType<typeof useHisabLinking> &
  ReturnType<typeof useHisabPlanner> &
  ReturnType<typeof useHisabAuth> &
  ReturnType<typeof useHisabEffects>;

/** A stable function that calls a part defined later in the same render (late-bound). */
export function useForward<K extends keyof Late>(h: Late, key: K): Late[K] {
  return useMemo(() => ((...args: any[]) => (h[key] as any)(...args)) as Late[K], [h, key]);
}
