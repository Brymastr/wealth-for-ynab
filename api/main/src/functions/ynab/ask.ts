import Anthropic from '@anthropic-ai/sdk';
import { ynabClientFactory } from 'util/helpers';
import { askHistoryStart, toAskData } from 'util/ask/data';
import { askQuestion, DEFAULT_MODEL } from 'util/ask/run';
import { parseAskRequest } from 'util/ask/request';
import { isBudgetId } from 'util/roomSettings';
import { basicCatch } from 'util/catchers';
import Parameters from 'util/ParameterStoreCache';
import SessionDatastore from 'datastore/Session';
import AskUsageDatastore from 'datastore/AskUsage';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

const environment = process.env.Environment ?? 'dev';
// The Claude API key, a SecureString in Parameter Store at /wealth-for-ynab/<env>/AnthropicApiKey
const secrets = new Parameters(['AnthropicApiKey'], `wealth-for-ynab/${environment}`, 300);
const sessions = new SessionDatastore();
const usage = new AskUsageDatastore();

const model = process.env.AskModel || DEFAULT_MODEL;
const effort = (['low', 'medium', 'high'] as const).find(x => x === process.env.AskEffort) ?? 'low';
const dailyLimit = Math.max(1, Number(process.env.AskDailyLimit) || 20);

let client: Anthropic | undefined;
let clientKey: string | undefined;

async function claude() {
  const apiKey = await secrets.get('AnthropicApiKey');
  if (!apiKey) throw { code: 503, message: "Ask your money isn't set up yet." };
  if (!client || clientKey !== apiKey) {
    client = new Anthropic({ apiKey, maxRetries: 1, timeout: 20_000 });
    clientKey = apiKey;
  }
  return client;
}

/**
 * Answers a plain-language question about one plan. Loads the plan's accounts, categories and recent
 * transactions from YNAB, lets Claude look at them through read-only tools, and returns the answer. The question,
 * the data and the answer are not stored; only a count of today's questions is, for the daily limit.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId, body } = input;
  if (!isBudgetId(budgetId)) throw { code: 400, message: 'Unknown plan' };
  const { question, history } = parseAskRequest(body);

  const user = await sessions.getUserBySession(sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };

  const anthropic = await claude();

  const used = await usage.take(user.HashKey, dailyLimit);
  if (used === null)
    throw {
      code: 429,
      message: `You've asked ${dailyLimit} questions today, the daily limit. Ask again tomorrow.`,
    };

  try {
    const { ynab, accessToken } = await ynabClientFactory(sessionToken);
    const since = askHistoryStart();
    const [transactions, accounts, groups] = await Promise.all([
      ynab.getTransactions(budgetId, accessToken, since),
      ynab.getAccounts(budgetId, accessToken),
      ynab.getCategoryGroups(budgetId, accessToken),
    ]);
    const data = toAskData(transactions, accounts, groups, since);

    const result = await askQuestion(
      params => anthropic.beta.messages.create(params),
      data,
      question,
      history,
      {
        model,
        effort,
      },
    );

    // Token counts for cost tracking. No question, answer or plan data goes in the logs.
    console.log(
      JSON.stringify({ event: 'ask', model: result.model, ...result.usage, steps: result.steps.length }),
    );

    return {
      body: {
        answer: result.answer,
        steps: result.steps,
        questionsLeft: Math.max(0, dailyLimit - used),
        dailyLimit,
      },
    };
  } catch (error) {
    await usage.giveBack(user.HashKey);
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
      throw { code: 503, message: "Ask your money isn't set up yet." };
    if (error instanceof Anthropic.RateLimitError)
      throw { code: 503, message: 'Claude is busy right now. Try again in a minute.' };
    if (error instanceof Anthropic.APIConnectionTimeoutError)
      throw { code: 504, message: 'That question took too long. Try a narrower one.' };
    if (error instanceof Anthropic.APIError) {
      console.error(JSON.stringify({ event: 'ask-error', status: error.status, type: error.name }));
      throw { code: 502, message: "Claude couldn't answer just now. Try again in a minute." };
    }
    throw error;
  }
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
