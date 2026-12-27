import axios from 'axios';
import { CPI_URL, Cpi, parseValetCpi } from './stats';
import { annotate } from './telemetry/span';

/** CPI comes out once a month, so one copy per Lambda container for half a day is plenty. */
const CACHE_MS = 12 * 60 * 60 * 1000;
let cached: { at: number; cpi: Cpi } | null = null;

/**
 * Canada's total CPI by month since 2000, or null when the Bank of Canada can't be reached. The stats page
 * still works without it; only the inflation-adjusted net worth needs it.
 */
export async function getCpi(now = Date.now()): Promise<Cpi | null> {
  if (cached && now - cached.at < CACHE_MS) return cached.cpi;
  try {
    const response = await axios.get(CPI_URL, { params: { start_date: '2000-01-01' }, timeout: 4000 });
    const cpi = parseValetCpi(response.data);
    if (cpi) cached = { at: now, cpi };
    return cpi ?? cached?.cpi ?? null;
  } catch (e) {
    annotate({ cpiUnavailable: true, cpiError: e instanceof Error ? e.message : 'unknown' });
    return cached?.cpi ?? null;
  }
}
