import type { ChangeKind } from '@/services/retirement';

/** How each kind of what-if change is shown and edited. */
export const CHANGE_KINDS: {
  kind: ChangeKind;
  label: string;
  amount: string;
  /** Has a from age; when false the change is a setting for the whole plan. */
  from: boolean;
  /** Has a to age as well. */
  until: boolean;
  /** The amount is a percent with decimals, not dollars. */
  decimals?: boolean;
}[] = [
  { kind: 'saving', label: 'Save more or less', amount: 'A month (less is minus)', from: true, until: true },
  {
    kind: 'spending',
    label: 'Spend more or less',
    amount: 'A month (less is minus)',
    from: true,
    until: true,
  },
  { kind: 'cost', label: 'One-time cost', amount: 'Amount', from: true, until: false },
  { kind: 'windfall', label: 'One-time money in', amount: 'Amount', from: true, until: false },
  { kind: 'retireAge', label: 'Retire at another age', amount: 'Age', from: false, until: false },
  {
    kind: 'returnRate',
    label: 'Another return',
    amount: 'Percent a year',
    from: false,
    until: false,
    decimals: true,
  },
];

export const kindInfo = (kind: ChangeKind) =>
  CHANGE_KINDS.find(info => info.kind === kind) ?? CHANGE_KINDS[0];

export const PRESETS = [
  { preset: 'payCut', label: 'Pay cut' },
  { preset: 'purchase', label: 'Big purchase' },
  { preset: 'retireEarly', label: 'Retire earlier' },
  { preset: 'lowReturns', label: 'Lower returns' },
  { preset: 'blank', label: 'Blank' },
] as const;
