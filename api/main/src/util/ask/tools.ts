import { AskData, AskTransaction } from './data';

/**
 * The tools Claude can call to look at one plan's data while it answers a question. They only read the data
 * already loaded for the question, so a tool call never reaches YNAB or changes anything.
 */

/** A tool's definition, as the Claude API takes it. */
export interface AskToolDefinition {
  name: string;
  description: string;
  input_schema: {
    type: 'object';
    properties: Record<string, unknown>;
    required?: string[];
  };
}

const filterProperties = {
  start_date: {
    type: 'string',
    description: 'First day to include, YYYY-MM-DD. Leave out for the start of history.',
  },
  end_date: { type: 'string', description: 'Last day to include, YYYY-MM-DD. Leave out for today.' },
  categories: {
    type: 'array',
    items: { type: 'string' },
    description:
      'Category names to include. Case does not matter, and a name matches any category containing it, so "dining" matches "Dining out".',
  },
  category_groups: {
    type: 'array',
    items: { type: 'string' },
    description: 'Category group names to include, matched the same way as categories.',
  },
  payees: {
    type: 'array',
    items: { type: 'string' },
    description: 'Payee names to include, matched the same way as categories ("uber" matches "Uber Eats").',
  },
  accounts: {
    type: 'array',
    items: { type: 'string' },
    description: 'Account names to include, matched the same way as categories.',
  },
  memo_contains: { type: 'string', description: 'Only transactions whose memo contains this text.' },
  direction: {
    type: 'string',
    enum: ['outflow', 'inflow', 'both'],
    description: 'outflow is money going out (spending), inflow is money coming in. Default both.',
  },
  include_transfers: {
    type: 'boolean',
    description:
      "Include transfers between the plan's own accounts. Default false, which is right for spending and income questions.",
  },
};

export const askTools: AskToolDefinition[] = [
  {
    name: 'list_accounts',
    description:
      'Every account in the plan with its type, whether it is on budget (cash and credit cards) or tracking (investments, loans, property), whether it is closed, and its balance today. Also returns net worth and the on-budget total.',
    input_schema: { type: 'object', properties: {} },
  },
  {
    name: 'list_categories',
    description:
      "The plan's categories with their group and this month's assigned, activity (spending is negative) and available amounts, plus each category's target when it has one. Income is categorized as \"Inflow: Ready to Assign\".",
    input_schema: {
      type: 'object',
      properties: {
        include_hidden: { type: 'boolean', description: 'Include hidden categories. Default false.' },
      },
    },
  },
  {
    name: 'sum_transactions',
    description:
      'Adds up transactions that match the filters and optionally groups the totals. Use it for questions like how much was spent on something, income by month, or the top payees. Outflows are negative and inflows positive. Returns the total, counts, the matched category names, and the largest groups.',
    input_schema: {
      type: 'object',
      properties: {
        ...filterProperties,
        group_by: {
          type: 'string',
          enum: ['none', 'category', 'category_group', 'payee', 'account', 'month', 'year'],
          description: 'How to group the totals. Default none.',
        },
        limit: {
          type: 'integer',
          description: 'How many groups to return, largest first. Default 20, at most 60.',
        },
      },
    },
  },
  {
    name: 'find_transactions',
    description:
      'Lists individual transactions that match the filters, for questions about specific purchases, the biggest charges, or checking what a total is made of.',
    input_schema: {
      type: 'object',
      properties: {
        ...filterProperties,
        sort: {
          type: 'string',
          enum: ['newest', 'oldest', 'largest_outflow', 'largest_inflow'],
          description: 'Default newest.',
        },
        limit: { type: 'integer', description: 'How many to return. Default 20, at most 50.' },
      },
    },
  },
];

export const askToolNames = askTools.map(tool => tool.name);

const round = (value: number) => Math.round(value * 100) / 100;

const asString = (value: unknown) => (typeof value === 'string' ? value.trim() : '');
const asStrings = (value: unknown): string[] =>
  (Array.isArray(value) ? value : typeof value === 'string' ? [value] : [])
    .filter((x): x is string => typeof x === 'string')
    .map(x => x.trim().toLowerCase())
    .filter(Boolean)
    .slice(0, 30);
const asDate = (value: unknown) => {
  const text = asString(value);
  return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : '';
};
const asLimit = (value: unknown, fallback: number, max: number) => {
  const number = typeof value === 'number' ? value : Number(value);
  if (!Number.isFinite(number) || number < 1) return fallback;
  return Math.min(Math.floor(number), max);
};

interface Filters {
  start: string;
  end: string;
  categories: string[];
  groups: string[];
  payees: string[];
  accounts: string[];
  memo: string;
  direction: 'outflow' | 'inflow' | 'both';
  includeTransfers: boolean;
}

export function parseFilters(input: Record<string, unknown>, data: AskData): Filters {
  const direction = input.direction === 'outflow' || input.direction === 'inflow' ? input.direction : 'both';
  return {
    start: asDate(input.start_date) || data.since,
    end: asDate(input.end_date) || data.today,
    categories: asStrings(input.categories),
    groups: asStrings(input.category_groups),
    payees: asStrings(input.payees),
    accounts: asStrings(input.accounts),
    memo: asString(input.memo_contains).toLowerCase(),
    direction,
    includeTransfers: input.include_transfers === true,
  };
}

const matchesAny = (value: string, terms: string[]) => {
  if (terms.length === 0) return true;
  const lower = value.toLowerCase();
  return terms.some(term => lower.includes(term));
};

export function filterTransactions(data: AskData, filters: Filters): AskTransaction[] {
  return data.transactions.filter(
    row =>
      row.date >= filters.start &&
      row.date <= filters.end &&
      (filters.includeTransfers || !row.transfer) &&
      (filters.direction === 'both' || (filters.direction === 'outflow' ? row.amount < 0 : row.amount > 0)) &&
      matchesAny(row.category, filters.categories) &&
      matchesAny(row.group, filters.groups) &&
      matchesAny(row.payee, filters.payees) &&
      matchesAny(row.account, filters.accounts) &&
      (!filters.memo || row.memo.toLowerCase().includes(filters.memo)),
  );
}

const groupKey: Record<string, (row: AskTransaction) => string> = {
  category: row => row.category || '(no category)',
  category_group: row => row.group || '(no group)',
  payee: row => row.payee || '(no payee)',
  account: row => row.account,
  month: row => row.date.substring(0, 7),
  year: row => row.date.substring(0, 4),
};

function sumTransactions(input: Record<string, unknown>, data: AskData) {
  const filters = parseFilters(input, data);
  const rows = filterTransactions(data, filters);
  const total = rows.reduce((sum, row) => sum + row.amount, 0);
  const inflow = rows.filter(row => row.amount > 0).reduce((sum, row) => sum + row.amount, 0);

  const result: Record<string, unknown> = {
    from: filters.start,
    to: filters.end,
    count: rows.length,
    total: round(total),
    inflow: round(inflow),
    outflow: round(total - inflow),
    matched_categories: [...new Set(rows.map(row => row.category).filter(Boolean))].slice(0, 40),
  };

  const by = typeof input.group_by === 'string' ? groupKey[input.group_by] : undefined;
  if (by) {
    const groups = new Map<string, { total: number; count: number }>();
    for (const row of rows) {
      const key = by(row);
      const group = groups.get(key) ?? { total: 0, count: 0 };
      group.total += row.amount;
      group.count += 1;
      groups.set(key, group);
    }
    const chronological = input.group_by === 'month' || input.group_by === 'year';
    const sorted = [...groups.entries()]
      .map(([key, group]) => ({ key, total: round(group.total), count: group.count }))
      .sort((a, b) => (chronological ? (a.key < b.key ? -1 : 1) : Math.abs(b.total) - Math.abs(a.total)));
    const limit = asLimit(input.limit, chronological ? 60 : 20, 60);
    result.groups = sorted.slice(0, limit);
    if (sorted.length > limit) {
      const rest = sorted.slice(limit);
      result.other_groups = {
        count: rest.length,
        total: round(rest.reduce((sum, group) => sum + group.total, 0)),
      };
    }
  }
  return result;
}

function findTransactions(input: Record<string, unknown>, data: AskData) {
  const filters = parseFilters(input, data);
  const rows = filterTransactions(data, filters);
  const sorted = [...rows];
  switch (input.sort) {
    case 'oldest':
      break;
    case 'largest_outflow':
      sorted.sort((a, b) => a.amount - b.amount);
      break;
    case 'largest_inflow':
      sorted.sort((a, b) => b.amount - a.amount);
      break;
    default:
      sorted.reverse();
  }
  const limit = asLimit(input.limit, 20, 50);
  return {
    from: filters.start,
    to: filters.end,
    count: rows.length,
    transactions: sorted.slice(0, limit).map(row => ({
      date: row.date,
      amount: row.amount,
      payee: row.payee,
      category: row.category,
      account: row.account,
      ...(row.memo ? { memo: row.memo.substring(0, 120) } : {}),
      ...(row.transfer ? { transfer: true } : {}),
    })),
  };
}

function listAccounts(data: AskData) {
  const open = data.accounts.filter(account => !account.closed);
  const netWorth = data.accounts.reduce((sum, account) => sum + account.balance, 0);
  const onBudget = data.accounts
    .filter(account => account.onBudget)
    .reduce((sum, account) => sum + account.balance, 0);
  return {
    net_worth: round(netWorth),
    on_budget_total: round(onBudget),
    accounts: [...open, ...data.accounts.filter(account => account.closed && account.balance !== 0)].map(
      account => ({
        name: account.name,
        type: account.type,
        on_budget: account.onBudget,
        balance: account.balance,
        ...(account.closed ? { closed: true } : {}),
      }),
    ),
  };
}

function listCategories(input: Record<string, unknown>, data: AskData) {
  const includeHidden = input.include_hidden === true;
  return {
    month: data.today.substring(0, 7),
    categories: data.categories
      .filter(category => includeHidden || !category.hidden)
      .map(category => ({
        group: category.group,
        name: category.name,
        assigned: category.assigned,
        activity: category.activity,
        available: category.available,
        ...(category.target !== null ? { target: category.target } : {}),
        ...(category.hidden ? { hidden: true } : {}),
      })),
  };
}

/** What a tool call found, as the JSON text the model reads. Unknown tools return an error the model can see. */
export function runAskTool(
  name: string,
  input: unknown,
  data: AskData,
): { content: string; isError: boolean } {
  const args = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  let result: unknown;
  switch (name) {
    case 'list_accounts':
      result = listAccounts(data);
      break;
    case 'list_categories':
      result = listCategories(args, data);
      break;
    case 'sum_transactions':
      result = sumTransactions(args, data);
      break;
    case 'find_transactions':
      result = findTransactions(args, data);
      break;
    default:
      return { content: `Unknown tool ${name}`, isError: true };
  }
  return { content: JSON.stringify(result), isError: false };
}

/** A few plain words on what a tool call looked at, shown under the answer so people can see where it came from. */
export function describeAskTool(name: string, input: unknown, data: AskData): string {
  const args = input && typeof input === 'object' ? (input as Record<string, unknown>) : {};
  if (name === 'list_accounts') return 'Account balances';
  if (name === 'list_categories') return "This month's categories";
  if (name !== 'sum_transactions' && name !== 'find_transactions') return name;

  const filters = parseFilters(args, data);
  const parts: string[] = [];
  const names = [
    ...asStrings(args.categories),
    ...asStrings(args.category_groups),
    ...asStrings(args.payees),
  ];
  if (names.length > 0) parts.push(names.slice(0, 4).join(', '));
  else
    parts.push(
      filters.direction === 'inflow'
        ? 'income'
        : filters.direction === 'outflow'
          ? 'spending'
          : 'transactions',
    );
  parts.push(`${filters.start} to ${filters.end}`);
  const by =
    typeof args.group_by === 'string' && args.group_by !== 'none'
      ? ` by ${args.group_by.replace('_', ' ')}`
      : '';
  const verb = name === 'sum_transactions' ? 'Totals of' : 'Transactions in';
  return `${verb} ${parts.join(', ')}${by}`;
}
