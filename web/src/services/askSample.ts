/**
 * Answers for the sample plans on the Ask page. Nothing here goes to Claude: the suggested questions get
 * answers written from made-up figures, in the same style the real answers come back in, and any other
 * question gets a note that only the suggested ones work on sample data.
 */

export const sampleQuestions = [
  'What did I spend on takeout this fall?',
  'Which categories went up the most this year?',
  'How much came in over the last three months?',
  'What were my five biggest purchases last month?',
] as const;

export interface SampleAnswer {
  answer: string;
  steps: string[];
}

const normalize = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9 ]/g, '')
    .replace(/\s+/g, ' ')
    .trim();

const iso = (date: Date) => date.toISOString().substring(0, 10);
const monthName = (date: Date) =>
  date.toLocaleString('en-CA', { month: 'long', year: 'numeric', timeZone: 'UTC' });

/** The most recent fall (September 1 to November 30) that has started. */
function lastFall(today: Date) {
  const year = today.getUTCMonth() >= 8 ? today.getUTCFullYear() : today.getUTCFullYear() - 1;
  return { start: `${year}-09-01`, end: `${year}-11-30`, year };
}

function lastMonth(today: Date) {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 1, 1));
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  return { start: iso(start), end: iso(end), name: monthName(start) };
}

function lastThreeMonths(today: Date) {
  const start = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth() - 3, 1));
  const end = new Date(Date.UTC(today.getUTCFullYear(), today.getUTCMonth(), 0));
  return { start: iso(start), end: iso(end), from: monthName(start), to: monthName(end) };
}

type Profile = 'household' | 'starter';

const profileFor = (budgetId: string): Profile => (budgetId === 'sample-starter' ? 'starter' : 'household');

function answers(profile: Profile, today: Date): SampleAnswer[] {
  const fall = lastFall(today);
  const month = lastMonth(today);
  const quarter = lastThreeMonths(today);
  const year = today.getUTCFullYear();
  const yearStart = `${year}-01-01`;
  const todayText = iso(today);

  if (profile === 'starter') {
    return [
      {
        answer: `You spent about $684 on Dining out from September 1 to November 30, ${fall.year}, across 31 transactions. October was the busiest month.\n- September: $198\n- October: $271\n- November: $215`,
        steps: [`Totals of dining, ${fall.start} to ${fall.end} by month`],
      },
      {
        answer: `Compared with the same months last year, Subscriptions rose the most, up 48% to about $56 a month. Groceries is up 19% to $503 a month, and Fun money is up 11%. Rent didn't change.`,
        steps: [
          `Totals of spending, ${year - 1}-01-01 to ${todayText} by category`,
          `Totals of spending, ${yearStart} to ${todayText} by category`,
        ],
      },
      {
        answer: `About $11,940 came in from ${quarter.from} to ${quarter.to}, nearly all of it pay. That's about $3,980 a month.\n- Paycheques: $11,820\n- Interest and refunds: $120`,
        steps: [`Totals of income, ${quarter.start} to ${quarter.end} by payee`],
      },
      {
        answer: `Your five biggest purchases in ${month.name} were:\n- Rent: $1,750\n- Groceries at No Frills: $142\n- Winter boots: $129\n- Groceries at No Frills: $118\n- Dinner out: $86`,
        steps: [`Transactions in spending, ${month.start} to ${month.end}`],
      },
    ];
  }

  return [
    {
      answer: `You spent about $1,312 on Dining out from September 1 to November 30, ${fall.year}, across 47 transactions, net of two refunds. That's about $437 a month.\n- September: $389\n- October: $462\n- November: $461`,
      steps: [`Totals of dining, ${fall.start} to ${fall.end} by month`],
    },
    {
      answer: `Compared with the same months last year, Subscriptions rose the most by share, up 31% to about $81 a month. Dining out is up 27%, or $95 more a month, and Groceries is up 17%, or $160 more a month. Travel came down by about $85 a month.`,
      steps: [
        `Totals of spending, ${year - 1}-01-01 to ${todayText} by category`,
        `Totals of spending, ${yearStart} to ${todayText} by category`,
      ],
    },
    {
      answer: `About $29,850 came in from ${quarter.from} to ${quarter.to}, or $9,950 a month on average.\n- Paycheques: $28,600\n- Interest: $410\n- Refunds and other: $840`,
      steps: [`Totals of income, ${quarter.start} to ${quarter.end} by payee`],
    },
    {
      answer: `Your five biggest purchases in ${month.name} were:\n- Flights for the holidays: $912\n- New winter tires: $684\n- Costco: $356\n- Insurance: $240\n- Groceries at Save-On: $214`,
      steps: [`Transactions in spending, ${month.start} to ${month.end}`],
    },
  ];
}

export const SAMPLE_OTHER_QUESTION =
  'On the sample plans I can only answer the suggested questions. Sign in with YNAB to ask about your own plan.';

/** The sample answer for one of the suggested questions on this sample plan, or a note for any other question. */
export function answerSampleQuestion(
  question: string,
  budgetId: string,
  today: Date = new Date(),
): SampleAnswer {
  const index = sampleQuestions.findIndex(sample => normalize(sample) === normalize(question));
  if (index === -1) return { answer: SAMPLE_OTHER_QUESTION, steps: [] };
  return answers(profileFor(budgetId), today)[index];
}
