import { computed, reactive, ref } from 'vue';
import { apiErrorMessage, useYnabDataApi } from '@/api/YnabDataApi';
import type { AskExchange, AskTurn } from '@/askTypes';
import { answerSampleQuestion, sampleQuestions } from '@/services/askSample';
import useBackend from './backend';
import useSession from './session';
import { BackendType } from './types';

/**
 * The Ask page's conversation, one per plan, kept in memory only: it's gone after a reload, and nothing from it
 * is saved in the browser or on the server. On the sample plans, answers come from made-up data in the browser
 * and nothing goes to Claude.
 */

export const MAX_QUESTION_LENGTH = 500;
/** Earlier exchanges sent along with a question, so follow-ups like "and last year?" make sense. */
const HISTORY_SENT = 3;

const conversations = reactive(new Map<string, AskTurn[]>());
const questionsLeft = ref<number | null>(null);
const limit = ref<{ size: number; period: 'day' | 'month' } | null>(null);
let nextId = 1;

/** The questions offered before anything has been asked. */
export const suggestedQuestions = sampleQuestions;

function failureText(error: unknown) {
  return apiErrorMessage(error) ?? "I couldn't reach the server. Check your connection and try again.";
}

export default function useAsk() {
  const { activeBackend, activeBackendType } = useBackend();
  const { getToken } = useSession();

  const budgetId = computed(() => activeBackend.value.selectedBudgetId.value);
  const isSample = computed(() => activeBackendType.value === BackendType.dummy);
  const turns = computed<AskTurn[]>(() => (budgetId.value ? (conversations.get(budgetId.value) ?? []) : []));
  const asking = computed(() => turns.value.some(turn => turn.status === 'asking'));

  function history(list: AskTurn[]): AskExchange[] {
    return list
      .filter(turn => turn.status === 'answered' && !turn.sample && turn.answer)
      .slice(-HISTORY_SENT)
      .map(turn => ({ question: turn.question, answer: turn.answer as string }));
  }

  async function ask(text: string) {
    const question = text.trim().substring(0, MAX_QUESTION_LENGTH);
    const id = budgetId.value;
    if (!question || !id || asking.value) return;

    const list = conversations.get(id) ?? [];
    const earlier = history(list);
    const turn = reactive<AskTurn>({ id: nextId++, question, status: 'asking', steps: [] });
    conversations.set(id, [...list, turn]);

    if (isSample.value) {
      // a short pause, so the sample feels like the real thing
      await new Promise(resolve => setTimeout(resolve, 600));
      const sample = answerSampleQuestion(question, id);
      Object.assign(turn, { status: 'answered', answer: sample.answer, steps: sample.steps, sample: true });
      return;
    }

    try {
      const client = useYnabDataApi(getToken.value as string);
      const response = await client.ask(id, question, earlier);
      Object.assign(turn, { status: 'answered', answer: response.answer, steps: response.steps });
      questionsLeft.value = response.questionsLeft;
      limit.value = { size: response.limit, period: response.period };
    } catch (error) {
      Object.assign(turn, { status: 'failed', error: failureText(error) });
    }
  }

  function clear() {
    if (budgetId.value) conversations.delete(budgetId.value);
  }

  return { turns, asking, isSample, questionsLeft, limit, ask, clear };
}
