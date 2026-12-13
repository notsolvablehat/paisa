import type { IncomeSource, Recurrence } from "./constants";

/** Everything below is in paise; dates are YYYY-MM-DD; months are YYYY-MM. */

export type Category = { id: string; name: string; icon: string; color: string; budget: number };
export type Txn = { id: string; categoryId: string; amount: number; note: string; date: string; billId: string | null };
export type Income = { id: string; source: IncomeSource; amount: number; note: string; date: string };
export type Goal = {
  id: string;
  name: string;
  target: number;
  monthly: number;
  assigned: number;
  /** Contributed during the viewed month. */
  contributedInMonth: number;
  /** Paused goals stay listed but aren't counted in safe-to-spend and take no new money. */
  paused: boolean;
};
export type Bill = {
  id: string;
  name: string;
  amount: number;
  dueOn: string;
  recurrence: Recurrence;
  categoryId: string;
  paid: boolean;
};

export type DashboardData = {
  today: string;
  month: string;
  settings: { monthlyBudget: number; dailyBudget: number; hardLimit: number };
  /** Real balance as of today. */
  balance: number;
  /** False until the user enters their balance (settings.balance_set_at): show "—", not a count down from ₹0. */
  balanceKnown: boolean;
  /**
   * YYYY-MM-DD the person started using paisa: account creation, or their earliest spend or income if older.
   * Months before it have nothing to show. Optional: an older server may not send it.
   */
  startedOn?: string;
  categories: Category[];
  transactions: Txn[]; // in the viewed month
  income: Income[]; // in the viewed month
  recentIncome: Income[]; // latest 5 up to the end of the viewed month
  goals: Goal[];
  bills: Bill[];
  history: {
    /** 12 months ending with the viewed month, oldest first. */
    months: { month: string; spent: number; income: number }[];
    /** 3 years ending with the viewed month's year, oldest first. */
    years: { year: number; spent: number; income: number }[];
    /** 6 months ending with the viewed month, oldest first. */
    incomeBySource: { month: string; bySource: Record<IncomeSource, number> }[];
  };
};

/** One line on the Transactions page: a spend or an income. */
export type LedgerRow = {
  id: string;
  kind: "spend" | "income";
  date: string;
  amount: number;
  note: string;
  categoryId: string | null;
  source: IncomeSource | null;
  billId: string | null;
};
export type LedgerData = { from: string; to: string; truncated: boolean; rows: LedgerRow[] };

export type ReminderRow = {
  id: string;
  seriesId: string;
  name: string;
  amount: number;
  dueOn: string;
  recurrence: Recurrence;
  categoryId: string;
  /** Date the linked spend was recorded; null while unpaid. */
  paidOn: string | null;
};
export type RemindersData = { from: string; to: string; rows: ReminderRow[] };
