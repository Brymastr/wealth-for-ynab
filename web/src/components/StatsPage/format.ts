import { formatCurrency } from '@/services/helper';

/** A share as a whole percent, or a dash when there's nothing to show. */
export function percent(share: number | null | undefined, digits = 0) {
  if (share === null || share === undefined || !Number.isFinite(share)) return '–';
  return `${(share * 100).toFixed(digits)}%`;
}

/** A change as a signed percent, like +12% or -3%. */
export function signedPercent(share: number | null | undefined) {
  if (share === null || share === undefined || !Number.isFinite(share)) return '–';
  const rounded = Math.round(share * 100);
  return `${rounded > 0 ? '+' : ''}${rounded}%`;
}

export const money = (value: number) => formatCurrency(value, true);
export const shortMoney = (value: number) => formatCurrency(value);
export const signedMoney = (value: number) => `${value > 0 ? '+' : ''}${formatCurrency(value, true)}`;

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const LONG_MONTHS = [
  'January',
  'February',
  'March',
  'April',
  'May',
  'June',
  'July',
  'August',
  'September',
  'October',
  'November',
  'December',
];

/** "2026-03" as "Mar 2026". */
export function monthLabel(month: string) {
  return `${MONTHS[Number(month.slice(5, 7)) - 1]} ${month.slice(0, 4)}`;
}

/** "2026-03" as "March". */
export function monthName(month: string) {
  return LONG_MONTHS[Number(month.slice(5, 7)) - 1];
}

/** A number of months as words: "8.5 months", "2 years 3 months". */
export function duration(months: number | null) {
  if (months === null || !Number.isFinite(months)) return '–';
  if (months < 24) return `${months.toFixed(months < 10 ? 1 : 0)} months`;
  const years = Math.floor(months / 12);
  const rest = Math.round(months - years * 12);
  return rest === 0 ? `${years} years` : `${years} years ${rest} months`;
}

const axisFormat = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  notation: 'compact',
  maximumFractionDigits: 1,
});

/** Chart axis labels: $800k, $1.2m. */
export function axisMoney(value: number) {
  return axisFormat.format(value).toLowerCase();
}
