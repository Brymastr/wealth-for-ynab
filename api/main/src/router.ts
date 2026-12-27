import type { APIGatewayProxyEvent, APIGatewayProxyHandler, APIGatewayProxyResult, Context } from 'aws-lambda';
import { trace } from '@opentelemetry/api';
import { createResponse } from 'util/helpers';

import { handler as logout } from './functions/other/logout';
import { handler as verifyToken } from './functions/other/verifyToken';
import { handler as getFxRates } from './functions/other/getFxRates';
import { handler as login } from './functions/ynab/login';
import { handler as token } from './functions/ynab/token';
import { handler as getBudgets } from './functions/ynab/getBudgets';
import { handler as getNetWorth } from './functions/ynab/getNetWorth';
import { handler as getIncome } from './functions/ynab/getIncome';
import { handler as getRegistered } from './functions/ynab/getRegistered';
import { handler as getRoomSettings } from './functions/ynab/getRoomSettings';
import { handler as putRoomSettings } from './functions/ynab/putRoomSettings';
import { handler as getAcb } from './functions/ynab/getAcb';
import { handler as putAcb } from './functions/ynab/putAcb';
import { handler as getQuestrade } from './functions/ynab/getQuestrade';
import { handler as putQuestrade } from './functions/ynab/putQuestrade';
import { handler as deleteQuestrade } from './functions/ynab/deleteQuestrade';
import { handler as deleteUserData } from './functions/ynab/deleteUserData';
import { handler as getQuestradeActivities } from './functions/ynab/getQuestradeActivities';
import { handler as getStats } from './functions/ynab/getStats';
import { handler as getStatsSettings } from './functions/ynab/getStatsSettings';
import { handler as putStatsSettings } from './functions/ynab/putStatsSettings';
import { handler as getPlannerSettings } from './functions/ynab/getPlannerSettings';
import { handler as putPlannerSettings } from './functions/ynab/putPlannerSettings';
import { handler as getCashFlow } from './functions/ynab/getCashFlow';

// One Lambda serves the whole API. API Gateway keeps a method for each route (template.yml, ApiFunction's
// events), so event.resource is the route template it matched, like /ynab/budgets/{budget_id}/income, and that
// picks the handler. Every handler is loaded when the function starts, in Lambda's init phase.

// Keep in step with ApiFunction's events in template.yml (router.test.ts checks both ways).
export const routes: Record<string, { name: string; handler: APIGatewayProxyHandler }> = {
  'GET /auth/logout': { name: 'logout', handler: logout },
  'POST /auth/verify': { name: 'verifyToken', handler: verifyToken },
  'GET /auth/ynab/login': { name: 'login', handler: login },
  'GET /auth/ynab/token': { name: 'token', handler: token },
  'GET /fx/usdcad': { name: 'getFxRates', handler: getFxRates },
  'GET /ynab/budgets': { name: 'getBudgets', handler: getBudgets },
  'GET /ynab/budgets/{budget_id}/netWorth/{granularity}': { name: 'getNetWorth', handler: getNetWorth },
  'GET /ynab/budgets/{budget_id}/income': { name: 'getIncome', handler: getIncome },
  'GET /ynab/budgets/{budget_id}/registered': { name: 'getRegistered', handler: getRegistered },
  'GET /ynab/budgets/{budget_id}/room-settings': { name: 'getRoomSettings', handler: getRoomSettings },
  'PUT /ynab/budgets/{budget_id}/room-settings': { name: 'putRoomSettings', handler: putRoomSettings },
  'GET /ynab/budgets/{budget_id}/stats': { name: 'getStats', handler: getStats },
  'GET /ynab/budgets/{budget_id}/stats-settings': { name: 'getStatsSettings', handler: getStatsSettings },
  'PUT /ynab/budgets/{budget_id}/stats-settings': { name: 'putStatsSettings', handler: putStatsSettings },
  'GET /ynab/budgets/{budget_id}/planner-settings': { name: 'getPlannerSettings', handler: getPlannerSettings },
  'PUT /ynab/budgets/{budget_id}/planner-settings': { name: 'putPlannerSettings', handler: putPlannerSettings },
  'GET /ynab/budgets/{budget_id}/cash-flow': { name: 'getCashFlow', handler: getCashFlow },
  'GET /ynab/acb': { name: 'getAcb', handler: getAcb },
  'PUT /ynab/acb': { name: 'putAcb', handler: putAcb },
  'GET /ynab/questrade': { name: 'getQuestrade', handler: getQuestrade },
  'PUT /ynab/questrade': { name: 'putQuestrade', handler: putQuestrade },
  'DELETE /ynab/questrade': { name: 'deleteQuestrade', handler: deleteQuestrade },
  'GET /ynab/questrade/activities': { name: 'getQuestradeActivities', handler: getQuestradeActivities },
  'DELETE /ynab/user-data': { name: 'deleteUserData', handler: deleteUserData },
};

export function routeKey(event: Partial<APIGatewayProxyEvent> | undefined) {
  return `${event?.httpMethod ?? ''} ${event?.resource ?? ''}`;
}

export async function handler(event: APIGatewayProxyEvent, context: Context): Promise<APIGatewayProxyResult> {
  const route = routes[routeKey(event)];
  if (!route) return createResponse(404, { message: 'Not found' });

  trace.getActiveSpan()?.setAttribute('app.handler', route.name);
  // midtown's handlers are async and never use the callback
  return (await route.handler(event, context, () => undefined)) as APIGatewayProxyResult;
}
