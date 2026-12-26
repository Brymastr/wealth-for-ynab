import { DEBT_TYPES } from '@/services/stats';
import type { DebtTerms, StatsAccount, StatsSettings } from '@/statsTypes';

/** A debt to pay off: what's owed (positive), its annual rate as a percent, and its minimum payment. */
export interface Debt {
  id: string;
  name: string;
  type: string;
  balance: number;
  rate: number;
  minimumPayment: number;
}

export type Strategy = 'avalanche' | 'snowball';

export interface DebtPayoff {
  debtId: string;
  /** Months from now until it's paid off, counting this month as 1. */
  month: number;
  interest: number;
}

export interface PayoffPlan {
  strategy: Strategy;
  /** Months until everything is paid, or null when the payments never catch up with the interest. */
  months: number | null;
  totalInterest: number;
  payoffs: DebtPayoff[];
  /** Total owed at the end of each month, starting from today. */
  owed: number[];
}

/** Plans longer than this are reported as never paying off. */
export const MAX_MONTHS = 600;

const round = (value: number) => Math.round(value * 100) / 100;

/** Credit cards and lines of credit have no minimum in YNAB, so start from a common one: 3%, at least $25. */
export function guessMinimumPayment(balanceOwed: number) {
  return Math.min(balanceOwed, Math.max(25, Math.round(balanceOwed * 0.03)));
}

export interface DebtRow {
  account: StatsAccount;
  owed: number;
  /** The rate and payment to use: the user's, then YNAB's, then (payment only) a guess. */
  rate: number | null;
  minimumPayment: number;
  rateFrom: 'you' | 'ynab' | 'missing';
  paymentFrom: 'you' | 'ynab' | 'guess';
}

/** Every open account that owes money, with the terms to plan with. */
export function debtRows(accounts: StatsAccount[], settings: StatsSettings): DebtRow[] {
  return accounts
    .filter(account => !account.closed && DEBT_TYPES.includes(account.type) && account.balance < 0)
    .map((account): DebtRow => {
      const owed = -account.balance;
      const entered: DebtTerms | undefined = settings.debts[account.id];
      const rate = entered?.rate ?? account.interestRate ?? null;
      const enteredPayment = entered?.minimumPayment ?? null;
      const minimumPayment = enteredPayment ?? account.minimumPayment ?? guessMinimumPayment(owed);
      return {
        account,
        owed,
        rate,
        minimumPayment,
        rateFrom: entered?.rate != null ? 'you' : account.interestRate != null ? 'ynab' : 'missing',
        paymentFrom: enteredPayment != null ? 'you' : account.minimumPayment != null ? 'ynab' : 'guess',
      };
    })
    .sort((a, b) => b.owed - a.owed);
}

/** The order debts get extra money: highest rate first (avalanche) or smallest balance first (snowball). */
export function payoffOrder(debts: Debt[], strategy: Strategy) {
  return [...debts].sort((a, b) =>
    strategy === 'avalanche'
      ? b.rate - a.rate || a.balance - b.balance
      : a.balance - b.balance || b.rate - a.rate,
  );
}

/**
 * Pays the debts month by month. Each month interest is added, every debt gets its minimum, and the extra
 * payment (plus the minimums of debts already paid off) goes to the first debt in the strategy's order.
 */
export function simulatePayoff(debts: Debt[], extraPayment: number, strategy: Strategy): PayoffPlan {
  const order = payoffOrder(debts, strategy);
  const balances = new Map(order.map(debt => [debt.id, debt.balance]));
  const interestPaid = new Map(order.map(debt => [debt.id, 0]));
  const paidOff = new Map<string, number>();
  const budget = order.reduce((total, debt) => total + debt.minimumPayment, 0) + Math.max(0, extraPayment);
  const owed: number[] = [];
  let totalInterest = 0;

  for (let month = 1; month <= MAX_MONTHS; month++) {
    const before = [...balances.values()].reduce((a, b) => a + b, 0);
    if (before <= 0.005) break;

    for (const debt of order) {
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0) continue;
      const interest = (balance * debt.rate) / 100 / 12;
      balances.set(debt.id, balance + interest);
      interestPaid.set(debt.id, (interestPaid.get(debt.id) ?? 0) + interest);
      totalInterest += interest;
    }

    let left = budget;
    for (const debt of order) {
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0) continue;
      const payment = Math.min(balance, debt.minimumPayment, left);
      balances.set(debt.id, balance - payment);
      left -= payment;
    }
    for (const debt of order) {
      if (left <= 0) break;
      const balance = balances.get(debt.id) ?? 0;
      if (balance <= 0) continue;
      const payment = Math.min(balance, left);
      balances.set(debt.id, balance - payment);
      left -= payment;
    }

    for (const debt of order) {
      if (!paidOff.has(debt.id) && (balances.get(debt.id) ?? 0) <= 0.005) {
        balances.set(debt.id, 0);
        paidOff.set(debt.id, month);
      }
    }

    const after = [...balances.values()].reduce((a, b) => a + b, 0);
    owed.push(round(after));
    // the payments don't cover the interest, so this never ends
    if (after >= before) {
      return { strategy, months: null, totalInterest: round(totalInterest), payoffs: payoffsOf(), owed };
    }
  }

  const done = [...balances.values()].every(balance => balance <= 0.005);
  return {
    strategy,
    months: done ? owed.length : null,
    totalInterest: round(totalInterest),
    payoffs: payoffsOf(),
    owed,
  };

  function payoffsOf(): DebtPayoff[] {
    return order
      .filter(debt => paidOff.has(debt.id))
      .map(debt => ({
        debtId: debt.id,
        month: paidOff.get(debt.id) as number,
        interest: round(interestPaid.get(debt.id) ?? 0),
      }))
      .sort((a, b) => a.month - b.month);
  }
}
