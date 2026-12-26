import { Account, CategoryGroupWithCategories, TransactionDetail } from 'ynab';
import { toAskData, AskData } from './data';
import { describeAskTool, runAskTool } from './tools';
import { askQuestion, buildMessages, MAX_ROUNDS } from './run';
import { parseAskRequest } from './request';

const account = (id: string, name: string, onBudget = true, balance = 0) =>
  ({
    id,
    name,
    type: onBudget ? 'checking' : 'otherAsset',
    on_budget: onBudget,
    closed: false,
    balance,
    deleted: false,
  }) as unknown as Account;

const transaction = (overrides: Partial<TransactionDetail>) =>
  ({
    id: Math.random().toString(),
    date: '2026-10-01',
    amount: -10000,
    account_id: 'chq',
    payee_name: 'Shop',
    category_id: 'cat-dining',
    category_name: 'Dining out',
    memo: null,
    transfer_account_id: null,
    deleted: false,
    subtransactions: [],
    ...overrides,
  }) as unknown as TransactionDetail;

const groups = [
  {
    id: 'g1',
    name: 'Everyday',
    hidden: false,
    deleted: false,
    categories: [
      {
        id: 'cat-dining',
        name: 'Dining out',
        hidden: false,
        deleted: false,
        budgeted: 300000,
        activity: -120500,
        balance: 179500,
        goal_target: 300000,
      },
      {
        id: 'cat-groceries',
        name: 'Groceries',
        hidden: false,
        deleted: false,
        budgeted: 800000,
        activity: -400000,
        balance: 400000,
      },
    ],
  },
  {
    id: 'g2',
    name: 'Internal Master Category',
    hidden: false,
    deleted: false,
    categories: [
      {
        id: 'rta',
        name: 'Inflow: Ready to Assign',
        hidden: false,
        deleted: false,
        budgeted: 0,
        activity: 0,
        balance: 0,
      },
    ],
  },
] as unknown as CategoryGroupWithCategories[];

const accounts = [account('chq', 'Chequing', true, 2500000), account('tfsa', 'TFSA', false, 40000000)];

function sample(since = '2023-01-01'): AskData {
  return toAskData(
    [
      transaction({ date: '2026-09-05', amount: -45000, payee_name: 'Uber Eats' }),
      transaction({ date: '2026-10-12', amount: -30000, payee_name: 'Pizza Place' }),
      transaction({ date: '2026-11-20', amount: -25500, payee_name: 'Uber Eats' }),
      transaction({ date: '2026-12-02', amount: -99000, payee_name: 'Uber Eats' }),
      transaction({
        date: '2026-10-15',
        amount: -150000,
        payee_name: 'Superstore',
        category_id: 'cat-groceries',
        category_name: 'Groceries',
      }),
      transaction({
        date: '2026-10-18',
        amount: 5000000,
        payee_name: 'Employer',
        category_id: 'rta',
        category_name: 'Inflow: Ready to Assign',
      }),
      transaction({
        date: '2026-10-19',
        amount: -1000000,
        payee_name: 'Transfer : TFSA',
        category_id: null,
        category_name: null,
        transfer_account_id: 'tfsa',
      }),
      transaction({
        date: '2026-11-01',
        amount: -80000,
        payee_name: 'Costco',
        category_id: null,
        category_name: 'Split',
        subtransactions: [
          {
            id: 's1',
            transaction_id: 'x',
            amount: -60000,
            category_id: 'cat-groceries',
            category_name: 'Groceries',
            deleted: false,
          },
          {
            id: 's2',
            transaction_id: 'x',
            amount: -20000,
            category_id: 'cat-dining',
            category_name: 'Dining out',
            deleted: false,
          },
        ] as unknown as TransactionDetail['subtransactions'],
      }),
      transaction({ date: '2022-12-31', amount: -1000 }),
      transaction({ date: '2026-10-20', amount: -5000, deleted: true }),
    ],
    accounts,
    groups,
    new Date('2026-12-26T06:00:00Z'),
    since,
  );
}

describe('toAskData', () => {
  it('keeps the whole history when no start day is given, starting at the first transaction', () => {
    const data = sample('');
    expect(data.since).toBe('2022-12-31');
    expect(data.transactions).toHaveLength(10);
  });

  it('expands splits, drops deleted and old rows, and converts to dollars', () => {
    const data = sample();
    expect(data.transactions).toHaveLength(9);
    const costco = data.transactions.filter(row => row.payee === 'Costco');
    expect(costco.map(row => [row.category, row.amount])).toEqual([
      ['Groceries', -60],
      ['Dining out', -20],
    ]);
    expect(costco[0].group).toBe('Everyday');
    expect(data.categories.map(c => c.name)).toEqual(['Dining out', 'Groceries']);
    expect(data.categories[0]).toMatchObject({
      assigned: 300,
      activity: -120.5,
      available: 179.5,
      target: 300,
    });
  });
});

describe('tools', () => {
  const data = sample();
  const run = (name: string, input: unknown) => JSON.parse(runAskTool(name, input, data).content);

  it('adds up spending in a category over a date range, leaving transfers out', () => {
    const fall = run('sum_transactions', {
      categories: ['dining'],
      start_date: '2026-09-01',
      end_date: '2026-11-30',
      direction: 'outflow',
    });
    expect(fall).toMatchObject({ count: 4, total: -120.5, matched_categories: ['Dining out'] });
  });

  it('groups by payee, largest first', () => {
    const byPayee = run('sum_transactions', { direction: 'outflow', group_by: 'payee', limit: 2 });
    expect(byPayee.groups.map((g: { key: string }) => g.key)).toEqual(['Uber Eats', 'Superstore']);
    expect(byPayee.groups[0]).toEqual({ key: 'Uber Eats', total: -169.5, count: 3 });
    expect(byPayee.other_groups).toEqual({ count: 2, total: -110 });
  });

  it('groups by month in order', () => {
    const months = run('sum_transactions', { categories: ['dining'], group_by: 'month' });
    expect(months.groups.map((g: { key: string }) => g.key)).toEqual([
      '2026-09',
      '2026-10',
      '2026-11',
      '2026-12',
    ]);
  });

  it('includes transfers only when asked', () => {
    expect(
      run('sum_transactions', { accounts: ['chequing'], start_date: '2026-10-19', end_date: '2026-10-19' })
        .count,
    ).toBe(0);
    expect(
      run('sum_transactions', {
        accounts: ['chequing'],
        start_date: '2026-10-19',
        end_date: '2026-10-19',
        include_transfers: true,
      }).total,
    ).toBe(-1000);
  });

  it('finds the largest charges', () => {
    const found = run('find_transactions', { sort: 'largest_outflow', limit: 2 });
    expect(found.transactions.map((t: { payee: string }) => t.payee)).toEqual(['Superstore', 'Uber Eats']);
    expect(found.count).toBe(8);
  });

  it('lists accounts with net worth', () => {
    expect(run('list_accounts', {})).toMatchObject({ net_worth: 42500, on_budget_total: 2500 });
  });

  it('ignores bad input and reports unknown tools', () => {
    expect(
      run('find_transactions', { start_date: 'last fall', limit: -4, categories: 'groceries' }).count,
    ).toBe(2);
    expect(runAskTool('delete_everything', {}, data)).toEqual({
      content: 'Unknown tool delete_everything',
      isError: true,
    });
  });

  it('describes a call in plain words', () => {
    expect(
      describeAskTool(
        'sum_transactions',
        { categories: ['Dining'], start_date: '2026-09-01', end_date: '2026-11-30', group_by: 'month' },
        data,
      ),
    ).toBe('Totals of dining, 2026-09-01 to 2026-11-30 by month');
    expect(describeAskTool('list_accounts', {}, data)).toBe('Account balances');
  });
});

describe('parseAskRequest', () => {
  it('needs a question of a sensible length', () => {
    expect(() => parseAskRequest({})).toThrow();
    expect(() => parseAskRequest(null)).toThrow();
    expect(() => parseAskRequest({ question: 'x'.repeat(501) })).toThrow();
  });

  it('keeps the last three well-formed exchanges', () => {
    const history = [1, 2, 3, 4].map(i => ({ question: `q${i}`, answer: `a${i}` }));
    const parsed = parseAskRequest({
      question: ' and last year? ',
      history: [...history, { question: 5 }, 'junk'],
    });
    expect(parsed.question).toBe('and last year?');
    expect(parsed.history.map(h => h.question)).toEqual(['q2', 'q3', 'q4']);
  });
});

type Params = Parameters<Parameters<typeof askQuestion>[0]>[0];

function fakeClaude(replies: Array<Record<string, unknown>>) {
  const calls: Params[] = [];
  const create = async (params: Params) => {
    calls.push(JSON.parse(JSON.stringify(params)));
    const reply = replies[Math.min(calls.length - 1, replies.length - 1)];
    return {
      model: 'claude-sonnet-5-6',
      usage: {
        input_tokens: 100,
        output_tokens: 20,
        cache_read_input_tokens: 50,
        cache_creation_input_tokens: 0,
      },
      ...reply,
    } as any;
  };
  return { create, calls };
}

const toolUse = (input: Record<string, unknown>) => ({
  stop_reason: 'tool_use',
  content: [{ type: 'tool_use', id: 'call-1', name: 'sum_transactions', input }],
});
const answer = (text: string) => ({ stop_reason: 'end_turn', content: [{ type: 'text', text }] });

describe('askQuestion', () => {
  it('puts the date and history start in the first message', () => {
    const messages = buildMessages(sample(), 'How much on takeout?', [{ question: 'Hi', answer: 'Hello' }]);
    expect(messages).toHaveLength(3);
    expect(messages[0].content).toContain('Today is 2026-12-26');
    expect(messages[2].content).toBe('How much on takeout?');
  });

  it('runs tool calls on the plan data and returns the answer', async () => {
    const { create, calls } = fakeClaude([
      toolUse({
        categories: ['dining'],
        start_date: '2026-09-01',
        end_date: '2026-11-30',
        direction: 'outflow',
      }),
      answer('You spent about $121 on dining out this fall.'),
    ]);
    const result = await askQuestion(create, sample(), 'What did I spend on takeout this fall?');
    expect(result.answer).toBe('You spent about $121 on dining out this fall.');
    expect(result.steps).toEqual(['Totals of dining, 2026-09-01 to 2026-11-30']);
    expect(result.usage).toMatchObject({ rounds: 2, inputTokens: 200, cacheReadTokens: 100 });

    const second = calls[1].messages;
    const toolResult = (second[second.length - 1].content as any[])[0];
    expect(toolResult.type).toBe('tool_result');
    expect(JSON.parse(toolResult.content).total).toBe(-120.5);
    expect(calls[0].model).toBe('claude-sonnet-5-6');
    expect(calls[0].tool_choice).toEqual({ type: 'auto' });
    expect(calls[0].fallbacks).toBe('default');
    expect(calls[0].max_tokens).toBe(2000);
  });

  it('makes Claude answer once the time budget is spent', async () => {
    let clock = 0;
    const { create, calls } = fakeClaude([toolUse({}), answer('Here is what I found.')]);
    const result = await askQuestion(
      async params => {
        clock += 25_000;
        return create(params);
      },
      sample(),
      'Everything?',
      [],
      { now: () => clock },
    );
    expect(result.answer).toBe('Here is what I found.');
    expect(calls[1].tool_choice).toEqual({ type: 'none' });
    expect(calls[1].messages[calls[1].messages.length - 1].role).toBe('system');
  });

  it('stops calling tools after the last round', async () => {
    const { create, calls } = fakeClaude([
      toolUse({}),
      toolUse({}),
      toolUse({}),
      toolUse({}),
      answer('Done.'),
    ]);
    await askQuestion(create, sample(), 'Loop?');
    expect(calls).toHaveLength(MAX_ROUNDS);
    expect(calls[MAX_ROUNDS - 1].tool_choice).toEqual({ type: 'none' });
  });

  it('turns a refusal into a plain message', async () => {
    const { create } = fakeClaude([{ stop_reason: 'refusal', content: [] }]);
    const result = await askQuestion(create, sample(), '?');
    expect(result.answer).toContain("can't help");
  });
});
