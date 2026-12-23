export interface WorthDate {
  date: string;
  worth: number;
  previous?: WorthDate;
  index?: number;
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
