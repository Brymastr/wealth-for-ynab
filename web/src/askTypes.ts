/** One question and its answer, as the ask endpoint takes earlier ones back for follow-up questions. */
export interface AskExchange {
  question: string;
  answer: string;
}

/** What the ask endpoint returns. */
export interface AskResponse {
  answer: string;
  /** What each look at the plan covered, in plain words. */
  steps: string[];
  /** Questions left under whichever limit is closer, today's or this month's. */
  questionsLeft: number;
  limit: number;
  period: 'day' | 'month';
}

/** A question on the Ask page, from the moment it's sent. */
export interface AskTurn {
  id: number;
  question: string;
  status: 'asking' | 'answered' | 'failed';
  answer?: string;
  steps: string[];
  error?: string;
  /** A made-up answer from the sample plans, not from Claude. */
  sample?: boolean;
}
