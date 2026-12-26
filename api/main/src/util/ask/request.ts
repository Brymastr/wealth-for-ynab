import { AskExchange, MAX_HISTORY, MAX_QUESTION_LENGTH } from './run';

export interface AskRequest {
  question: string;
  history: AskExchange[];
}

const MAX_ANSWER_LENGTH = 2000;

/** The question and up to three earlier exchanges from a request body, or a 400 error. */
export function parseAskRequest(body: unknown): AskRequest {
  const input = body && typeof body === 'object' ? (body as Record<string, unknown>) : {};
  const question = typeof input.question === 'string' ? input.question.trim() : '';
  if (!question) throw { code: 400, message: 'Ask a question first' };
  if (question.length > MAX_QUESTION_LENGTH)
    throw { code: 400, message: `Keep the question under ${MAX_QUESTION_LENGTH} characters` };

  const history = (Array.isArray(input.history) ? input.history : [])
    .filter(
      (x): x is AskExchange =>
        Boolean(x) && typeof x === 'object' && typeof x.question === 'string' && typeof x.answer === 'string',
    )
    .slice(-MAX_HISTORY)
    .map(({ question, answer }) => ({
      question: question.trim().substring(0, MAX_QUESTION_LENGTH),
      answer: answer.trim().substring(0, MAX_ANSWER_LENGTH),
    }))
    .filter(({ question, answer }) => question && answer);

  return { question, history };
}
