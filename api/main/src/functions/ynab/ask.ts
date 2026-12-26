import Anthropic from '@anthropic-ai/sdk';
import { oidcFederationProvider } from '@anthropic-ai/sdk/lib/credentials/oidc-federation';
import { ynabClientFactory } from 'util/helpers';
import { toAskData } from 'util/ask/data';
import TransactionCache from 'util/ask/transactionCache';
import { askQuestion, DEFAULT_MODEL } from 'util/ask/run';
import { parseAskRequest } from 'util/ask/request';
import {
  ANTHROPIC_AUDIENCE,
  awsIdentityToken,
  federationConfig,
  FEDERATION_PARAMETERS,
  signInFailure,
} from 'util/ask/federation';
import { isBudgetId } from 'util/roomSettings';
import { basicCatch } from 'util/catchers';
import Parameters from 'util/ParameterStoreCache';
import SessionDatastore from 'datastore/Session';
import AskUsageDatastore from 'datastore/AskUsage';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware from 'middleware/apiGateway';
import requireFeature from 'middleware/feature';
import sessionMiddleware from 'middleware/sessionToken';
import parameterMiddleware, { Result as ParametersResult } from 'middleware/parameters';
import respond, { ApiResponse } from 'middleware/respond';

const environment = process.env.Environment ?? 'dev';
// The Claude Console IDs of the federation rule this Lambda signs in with, plain strings in Parameter Store at
// /wealth-for-ynab/<env>/Anthropic*. There's no API key: the Lambda's own AWS role is its identity.
const settings = new Parameters([...FEDERATION_PARAMETERS], `wealth-for-ynab/${environment}`, 300);
const sessions = new SessionDatastore();
const usage = new AskUsageDatastore();
// Lives as long as this Lambda instance; see TransactionCache. Nothing is written to disk or the database.
const transactionCache = new TransactionCache();

const model = process.env.AskModel || DEFAULT_MODEL;
const effort = (['low', 'medium', 'high'] as const).find(x => x === process.env.AskEffort) ?? 'low';
const limits = {
  day: Math.max(1, Number(process.env.AskDailyLimit) || 10),
  month: Math.max(1, Number(process.env.AskMonthlyLimit) || 100),
};

const notSetUp = { code: 503, message: "Ask your money isn't set up yet." };

let client: Anthropic | undefined;
let clientSettings: string | undefined;

async function claude() {
  const config = federationConfig(await settings.get([...FEDERATION_PARAMETERS]));
  if (!config) throw notSetUp;
  const key = JSON.stringify(config);
  if (!client || clientSettings !== key) {
    client = new Anthropic({
      credentials: oidcFederationProvider({
        ...config,
        identityTokenProvider: awsIdentityToken,
        baseURL: ANTHROPIC_AUDIENCE,
        fetch: globalThis.fetch.bind(globalThis),
      }),
      maxRetries: 1,
      timeout: 20_000,
    });
    clientSettings = key;
  }
  return client;
}

/**
 * Answers a plain-language question about one plan. Loads the plan's accounts, categories and whole transaction
 * history from YNAB (transactions from this instance's memory plus YNAB's changes, when it has them), lets Claude
 * look at them through read-only tools, and returns the answer. The question, the data and the answer are not
 * stored; only counts of today's and this month's questions are, for the limits.
 */
async function main(input: ParametersResult): Promise<ApiResponse> {
  const { sessionToken, budgetId, body } = input;
  if (!isBudgetId(budgetId)) throw { code: 400, message: 'Unknown plan' };
  const { question, history } = parseAskRequest(body);

  const user = await sessions.getUserBySession(sessionToken);
  if (!user?.HashKey) throw { code: 401, message: 'Invalid session token' };

  const anthropic = await claude();

  const taken = await usage.take(user.HashKey, limits);
  if (!taken.ok)
    throw {
      code: 429,
      message:
        taken.reached === 'day'
          ? `You've asked ${limits.day} questions today, the daily limit. Ask again tomorrow.`
          : `You've asked ${limits.month} questions this month, the monthly limit. Ask again next month.`,
    };
  // Whichever limit is closer is the one the page shows.
  const left = { day: limits.day - taken.used.day, month: limits.month - taken.used.month };
  const period = left.month < left.day ? 'month' : 'day';

  try {
    const { ynab, accessToken } = await ynabClientFactory(sessionToken);
    const [{ transactions, delta }, accounts, groups] = await Promise.all([
      transactionCache.get(user.HashKey, budgetId, knowledge =>
        ynab.getTransactionsDelta(budgetId, accessToken, knowledge),
      ),
      ynab.getAccounts(budgetId, accessToken),
      ynab.getCategoryGroups(budgetId, accessToken),
    ]);
    const data = toAskData(transactions, accounts, groups);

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

    // Token counts for cost tracking, and whether Claude looked at the plan at all: an answer with no tool calls is
    // almost always a decline or an off-topic question, so a run of them shows misuse. No question, answer or plan
    // data goes in the logs.
    console.log(
      JSON.stringify({
        event: 'ask',
        model: result.model,
        ...result.usage,
        steps: result.steps.length,
        noTools: result.steps.length === 0,
        stopReason: result.stopReason,
        transactions: transactions.length,
        delta,
      }),
    );

    return {
      body: {
        answer: result.answer,
        steps: result.steps,
        questionsLeft: Math.max(0, left[period]),
        limit: limits[period],
        period,
      },
    };
  } catch (error) {
    await usage.giveBack(user.HashKey);
    // The STS token or its exchange failed: outbound federation off, the role missing its permission, or a
    // Console rule that doesn't match this role. The name says which, without any token in the log.
    const failure = signInFailure(error);
    if (failure) {
      console.error(JSON.stringify({ event: 'ask-sign-in-error', ...failure }));
      throw notSetUp;
    }
    if (error instanceof Anthropic.AuthenticationError || error instanceof Anthropic.PermissionDeniedError)
      throw notSetUp;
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
  .use(requireFeature('Ask'))
  .use(sessionMiddleware)
  .use(parameterMiddleware)
  .use(main)
  .use(respond)
  .catch(basicCatch)
  .apiGatewayHandler();
