import type { Province } from '@/services/tax';
export interface WorthDate {
  date: string;
  worth: number;
  previous?: WorthDate;
  index?: number;
  /** A month after the latest one, projected (Horizon's net worth chart): its likely range. */
  projected?: { low: number; high: number };
}

export interface DateRange {
  startDate: string;
  endDate: string;
}

export interface DateRangeIndices {
  startIndex: number;
  endIndex: number;
}

export interface Budget {
  id: string;
  name: string;
  lastModified: string;
  firstMonth: string;
  lastMonth: string;
  monthlyNetWorth?: WorthDate[];
  forecast?: WorthDate[];
  selectedStartIndex?: number;
  selectedEndIndex?: number;
  selectedForecastStartIndex?: number;
  selectedForecastEndIndex?: number;
  selectedStartDate?: string;
  selectedEndDate?: string;
  selectedForecastStartDate?: string;
  selectedForecastEndDate?: string;
  dateList?: string[];
  income?: IncomeTransaction[];
  selectedIncomeSourceIds?: string[];
  registered?: RegisteredData;
  roomSettings?: RoomSettings;
  cashFlowSettings?: CashFlowSettings;
}

/** An inflow that could be income, as the API returns it. Amounts are in the budget's currency. */
export interface IncomeTransaction {
  id: string;
  date: string;
  amount: number;
  payeeId: string | null;
  payeeName: string | null;
  accountId: string;
  accountName: string;
  memo: string | null;
}

export type Cadence = 'weekly' | 'biweekly' | 'semimonthly' | 'monthly';

/** A payee that pays on a steady schedule. */
export interface IncomeSource {
  payeeId: string;
  payeeName: string;
  cadence: Cadence;
  deposits: number;
  total: number;
  firstDate: string;
  lastDate: string;
}

/**
 * - regular: a paycheque on an expected payday
 * - espp: a regular paycheque that came in lower (memo contains "ESPP")
 * - rsu: a regular paycheque with RSU tax righting added (memo contains "RSU")
 * - bonus: memo contains "Bonus"
 * - extra: an untagged deposit that didn't land on an expected payday
 */
export type IncomeKind = 'regular' | 'espp' | 'rsu' | 'bonus' | 'extra';

export interface ClassifiedIncome extends IncomeTransaction {
  kind: IncomeKind;
  /** The expected payday this deposit belongs to, if it landed on one. */
  payday: string | null;
}

export interface IncomeYear {
  year: number;
  /** Regular paycheques, including ones tagged ESPP or RSU. */
  regular: number;
  bonus: number;
  extra: number;
  total: number;
  paycheques: number;
  /** Average of untagged regular paycheques. */
  averageRegular: number | null;
}

export interface IncomeSummary {
  allTime: number;
  thisYear: number;
  latest: ClassifiedIncome | null;
  averageRegularThisYear: number | null;
  /** The first year with regular paycheques, to compare this year's average against. */
  firstYear: IncomeYear | null;
  years: IncomeYear[];
  /** Regular paycheques (including ESPP and RSU) from the main source, oldest first. */
  regularPay: ClassifiedIncome[];
}

/** The registered account types the contribution room page tracks. */
export type RoomType = 'tfsa' | 'rrsp' | 'fhsa';

/** An account as the registered endpoint returns it. Balances are in the budget's currency. */
export interface RegisteredAccount {
  id: string;
  name: string;
  /** YNAB's account type, such as checking, savings or otherAsset. */
  type: string;
  onBudget: boolean;
  closed: boolean;
  balance: number;
}

/** Money moving into or out of an account. Positive is money in. */
export interface RegisteredTransaction {
  id: string;
  date: string;
  amount: number;
  accountId: string;
  transferAccountId: string | null;
  payeeName: string | null;
  memo: string | null;
}

export interface RegisteredData {
  accounts: RegisteredAccount[];
  /** The accounts whose transactions were loaded. */
  accountIds: string[];
  transactions: RegisteredTransaction[];
}

/** TFSA room on January 1 of `year`, before that year's contributions, as CRA My Account shows it. */
export interface TfsaStart {
  year: number;
  room: number;
}

/**
 * The RRSP deduction limit for `year` from a notice of assessment, and optionally earned income and pension
 * adjustments by year (to estimate the next year's limit).
 */
export interface RrspStart {
  year: number;
  limit: number;
  earnedIncome?: Record<string, number>;
  pensionAdjustment?: Record<string, number>;
}

/** FHSA participation room for `year`, and contributions (and RRSP transfers) made in years before it. */
export interface FhsaStart {
  year: number;
  room: number;
  contributedBefore: number;
}

export interface RoomSettings {
  /** The type the user picked for each account. Accounts not listed fall back to a guess from their name. */
  accountTypes: Record<string, RoomType | 'none'>;
  tfsa: TfsaStart | null;
  rrsp: RrspStart | null;
  fhsa: FhsaStart | null;
  /** What the contribution optimizer was last given, so it opens the same way next time. */
  optimizer?: OptimizerSettings | null;
  /** The tax estimate's inputs. */
  tax?: TaxSettings | null;
}

/**
 * The tax estimate's inputs: a province, and amounts by tax year ("2026") typed in over the figures it starts
 * from (YNAB take-home, RRSP and FHSA contributions).
 */
export interface TaxSettings {
  province: Province | null;
  employment: Record<string, number>;
  other: Record<string, number>;
  rrsp: Record<string, number>;
  fhsa: Record<string, number>;
  withheld: Record<string, number>;
}

/** The contribution optimizer's inputs. Amounts left null fall back to figures from YNAB. */
export interface OptimizerSettings {
  province: Province;
  /** Which year to plan: the one open now, or the next one. */
  year: 'current' | 'next';
  /** Taxable income for the year, before RRSP and FHSA deductions. */
  income: number | null;
  /** How much to put away in the year. */
  savings: number | null;
  /** Expected yearly taxable income in retirement, in today's dollars. */
  retirementIncome: number | null;
  firstHome: boolean;
  /** Part of the savings needed within a few years. */
  soon: number;
}

/**
 * How one movement in a registered account counts:
 * - contribution / withdrawal: money moved in from, or out to, an account of another type (or a memo says so)
 * - internal: a transfer between two accounts of the same type, which doesn't touch room
 * - other: interest, gains, fees and balance adjustments, which don't touch room either
 */
export type MovementKind = 'contribution' | 'withdrawal' | 'internal' | 'other';

export interface RoomMovement extends RegisteredTransaction {
  roomType: RoomType;
  accountName: string;
  kind: MovementKind;
  /** The year whose room it counts against: the calendar year, or for RRSP the deduction year. */
  roomYear: number;
}

export interface RoomYear {
  year: number;
  /** Room available at the start of the year (for RRSP, the deduction limit). */
  available: number;
  /** The new room the year added (for the first year, the figure entered). */
  added: number;
  contributions: number;
  withdrawals: number;
  /** available minus contributions; negative means over. */
  remaining: number;
  /** False when the year's dollar limit isn't published yet and last year's was used. */
  limitPublished: boolean;
  /** RRSP only: the year before had no earned income entered, so `added` leaves its new room out. */
  missingIncome?: boolean;
}

export interface RoomSummary {
  type: RoomType;
  years: RoomYear[];
  /** The year the room is open for today (for RRSP, the deduction year whose deadline hasn't passed). */
  current: RoomYear | null;
  /** An estimate of next year's starting room, or null when it can't be worked out. */
  next: RoomYear | null;
  /** Something the person should know, such as an over-contribution, in plain words. */
  warning: string | null;
  /** FHSA only: how much of the $40,000 lifetime limit is left after this year's contributions. */
  lifetimeLeft?: number;
}

/** What a movement of cash is: money in, money out, or a transfer to or from a tracking account. */
export type CashFlowKind = 'income' | 'spending' | 'saving';

/** One movement of money in an on-budget account, as the API returns it. Amounts are in dollars. */
export interface CashFlowTransaction {
  id: string;
  date: string;
  amount: number;
  kind: CashFlowKind;
  payeeName: string | null;
  accountName: string;
}

/** The last two years of cash movements for the forecast, and what the on-budget accounts hold today. */
export interface CashFlowData {
  /** The first day of history included, YYYY-MM-DD. */
  since: string;
  cashBalance: number;
  accountCount: number;
  transactions: CashFlowTransaction[];
}

/** What the user picked on the forecast page for a plan. */
export interface CashFlowSettings {
  /** Months ahead: 3, 6 or 12. */
  horizon: number;
  /** Big one-off transactions the user chose to keep in the forecast. */
  includedOneOffIds: string[];
}
