import { APIGatewayProxyHandler } from 'aws-lambda';
import { createResponse } from 'util/helpers';
import { isIsoDate, valetRates } from 'util/acb';
import { timeoutSignal } from 'util/questrade';

const VALET = 'https://www.bankofcanada.ca/valet/observations/FXUSDCAD/json';
const MAX_DAYS = 3660;

/**
 * Bank of Canada daily USD/CAD rates between two dates, as { rates: { 'YYYY-MM-DD': rate } }. The series starts
 * on 2017-01-03; earlier dates come back empty and the web app asks for the rate instead.
 */
export const handler: APIGatewayProxyHandler = async event => {
  const start = event.queryStringParameters?.start;
  const end = event.queryStringParameters?.end;
  if (!isIsoDate(start) || !isIsoDate(end) || start > end) {
    return createResponse(400, { message: 'start and end must be YYYY-MM-DD, start first' });
  }
  if ((Date.parse(end) - Date.parse(start)) / 86_400_000 > MAX_DAYS) {
    return createResponse(400, { message: 'At most ten years at a time' });
  }

  const url = `${VALET}?start_date=${start}&end_date=${end}`;
  const response = await fetch(url, { signal: timeoutSignal(8000) });
  if (!response.ok) return createResponse(502, { message: 'The Bank of Canada did not answer' });

  return createResponse(200, { rates: valetRates(await response.json()) });
};
