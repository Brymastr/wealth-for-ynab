export type StatsView =
  'savings' | 'breakdown' | 'spending' | 'review' | 'runway' | 'income' | 'real' | 'debt';

/** The stats page's tabs, in order, with a shorter label for phones. */
export const STATS_VIEWS: { id: StatsView; label: string; short: string }[] = [
  { id: 'savings', label: 'Savings rate', short: 'Savings' },
  { id: 'breakdown', label: 'Net worth mix', short: 'Mix' },
  { id: 'spending', label: 'Spending trends', short: 'Spending' },
  { id: 'review', label: 'Year in review', short: 'Year' },
  { id: 'runway', label: 'Runway', short: 'Runway' },
  { id: 'income', label: 'Income stability', short: 'Income' },
  { id: 'real', label: 'Real net worth', short: 'Real' },
  { id: 'debt', label: 'Debt payoff', short: 'Debt' },
];
