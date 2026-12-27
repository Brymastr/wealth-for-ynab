import YNAB from 'util/Ynab';
import Parameters from 'util/ParameterStoreCache';
import { basicCatch } from 'util/catchers';
import { ClientConfig } from 'util/OAuth2Client';
import YnabDatastore, { Schema as YnabSchema } from 'datastore/Ynab';
import InfoDatastore, { Schema as InfoSchema } from 'datastore/Info';
import SessionDatastore, { Schema as SessionSchema } from 'datastore/Session';
import { Orchestrator } from 'midtown';
import apiGatewayMiddleware, { Result as ApiGatewayParsedResult } from 'middleware/apiGateway';
import redirect, { Redirect } from 'middleware/redirect';
import { Tokens } from 'datastore/Ynab';
import { tokensFromResponse } from 'util/ynabTokens';
import { annotate } from 'util/telemetry/span';

const parameterKeys = ['ClientId', 'ClientSecret'];
const parameters = new Parameters(parameterKeys, 'YNAB', 5000);

async function main({ headers, queryStringParameters }: ApiGatewayParsedResult): Promise<Redirect> {
  const { Host } = headers;

  const host = `https://${Host}/Prod`;

  const { code, state } = queryStringParameters ?? {};

  // Get YNAB auth tokens
  const [clientId, clientSecret] = await parameters.get(['ClientId', 'ClientSecret']);

  const config: ClientConfig = {
    clientId,
    clientSecret,
    authRedirectUri: `${host}/auth/ynab/token`,
  };

  const ynab = new YNAB(config);

  const tokens: Tokens = tokensFromResponse(await ynab.getAccessToken(code));

  // Check if user with this ynab user id exists
  const ynabUser = await ynab.getUser(tokens.AccessToken);

  const ynabDatastore = new YnabDatastore();
  const infoDatastore = new InfoDatastore();
  const sessionDatastore = new SessionDatastore();

  // upsert ynab, return hashkey
  const ynabUpsertSchema: YnabSchema = {
    UserId: ynabUser.id,
    ...tokens,
  };
  const upsertYnabResult = await ynabDatastore.upsert(ynabUpsertSchema);

  // upsert info and session
  const infoUpsertSchema: InfoSchema = {
    HashKey: upsertYnabResult.HashKey,
  };
  const sessionUpsertSchema: SessionSchema = {
    HashKey: upsertYnabResult.HashKey,
  };
  const [infoResult, sessionResult] = await Promise.all([
    infoDatastore.upsert(infoUpsertSchema),
    sessionDatastore.upsert(sessionUpsertSchema),
  ]);

  // The session goes back in the URL's fragment (after #), which browsers never send to a server, so it can't
  // land in an access log on the way to the web app. The span says a sign-in happened, and nothing about who.
  annotate({ signIn: true, firstTime: infoResult?.DateCreated === infoResult?.LastLogin });
  const fragment = new URLSearchParams({
    sessionToken: sessionResult.SessionToken,
    sessionExpiration: String(sessionResult.Expiration),
  });
  return { location: `${state}login#${fragment}` };
}

export const handler = new Orchestrator()
  .use(apiGatewayMiddleware)
  .use(main)
  .use(redirect)
  .catch(basicCatch)
  .apiGatewayHandler();
