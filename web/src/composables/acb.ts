import { computed, ref } from 'vue';
import useBackend from '@/composables/backend';
import useSession from '@/composables/session';
import { BackendType } from './types';
import { AcbApi, getUsdCadRates } from '@/api/AcbApi';
import { sampleAcbTransactions } from '@/api/acbSample';
import { addDays, gainsByYear, holdings, parseCsv, type AcbTransaction, type FxRates } from '@/services/acb';

const STORAGE_KEY = 'wealth-acb';
// Bank of Canada's FXUSDCAD series starts here; earlier trades need a rate typed in.
const FX_SERIES_START = '2017-01-03';

// Shared by everything on the page.
const transactions = ref<AcbTransaction[]>([]);
const rates = ref<FxRates>({});
const loadedFor = ref<string | null>(null);
const loading = ref(false);
const loadFailed = ref(false);
const saveFailed = ref(false);
const ratesFailed = ref(false);
const fetchedRanges = new Set<string>();

let counter = 0;
export const newId = () =>
  `t${Date.now().toString(36)}${(counter++).toString(36)}${Math.random().toString(36).slice(2, 6)}`;

function browserCopy(key: string): AcbTransaction[] | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:${key}`);
    return raw ? (JSON.parse(raw) as AcbTransaction[]) : null;
  } catch {
    return null;
  }
}

export default function useAcb() {
  const { activeBackendType } = useBackend();
  const { getToken } = useSession();

  const backendKey = computed(() => activeBackendType.value ?? BackendType.none);
  const isSample = computed(() => backendKey.value === BackendType.dummy);
  const api = () => new AcbApi(getToken.value as string);

  const list = computed(() => holdings(transactions.value, rates.value));
  const years = computed(() => gainsByYear(list.value));
  const loaded = computed(() => loadedFor.value === backendKey.value);
  const securities = computed(() => [...new Set(transactions.value.map(tx => tx.security))].sort());

  /** Looks up Bank of Canada rates for USD trades that have no rate of their own. */
  async function fillRates() {
    const needed = transactions.value
      .filter(tx => tx.currency === 'USD' && !tx.fxRate && tx.date >= FX_SERIES_START)
      .map(tx => tx.date)
      .sort();
    if (needed.length === 0) return;
    const start = addDays(needed[0], -7);
    const end = needed.at(-1) as string;
    const range = `${start}:${end}`;
    if ([...fetchedRanges].some(known => known.split(':')[0] <= start && known.split(':')[1] >= end)) return;
    try {
      // ten years at most per request
      let from = start;
      while (from <= end) {
        const to = [addDays(from, 3650), end].sort()[0];
        rates.value = { ...rates.value, ...(await getUsdCadRates(from, to)) };
        from = addDays(to, 1);
      }
      fetchedRanges.add(range);
      ratesFailed.value = false;
    } catch (e) {
      console.warn('Could not load exchange rates', e);
      ratesFailed.value = true;
    }
  }

  async function load() {
    const key = backendKey.value;
    loading.value = true;
    loadFailed.value = false;
    try {
      if (key === BackendType.ynab) {
        const saved = await api().getTransactions();
        // a browser copy from before the account had any is sent up so it isn't lost
        const local = browserCopy(key);
        if (saved.length === 0 && local && local.length > 0) {
          transactions.value = local;
          await persist();
        } else transactions.value = saved;
      } else if (key === BackendType.dummy) {
        transactions.value = browserCopy(key) ?? sampleAcbTransactions();
      } else transactions.value = browserCopy(key) ?? [];
      loadedFor.value = key;
    } catch (e) {
      console.error(e);
      transactions.value = browserCopy(key) ?? [];
      loadFailed.value = true;
      loadedFor.value = key;
    } finally {
      loading.value = false;
    }
    await fillRates();
  }

  /** Saves in this browser straight away, then on the account. */
  async function persist() {
    const key = backendKey.value;
    localStorage.setItem(`${STORAGE_KEY}:${key}`, JSON.stringify(transactions.value));
    if (key !== BackendType.ynab) return;
    try {
      await api().putTransactions(transactions.value);
      saveFailed.value = false;
    } catch (e) {
      console.warn('Could not save transactions to the account', e);
      saveFailed.value = true;
    }
  }

  async function upsert(tx: AcbTransaction) {
    const index = transactions.value.findIndex(existing => existing.id === tx.id);
    const next = [...transactions.value];
    if (index >= 0) next[index] = tx;
    else next.push(tx);
    transactions.value = next;
    await persist();
    await fillRates();
  }

  async function remove(id: string) {
    transactions.value = transactions.value.filter(tx => tx.id !== id);
    await persist();
  }

  /** Adds the rows of a CSV file. Returns the problems with lines that were left out. */
  async function importCsv(text: string) {
    const result = parseCsv(text, newId);
    if (result.transactions.length > 0) {
      transactions.value = [...transactions.value, ...result.transactions];
      await persist();
      await fillRates();
    }
    return result;
  }

  async function resetSample() {
    transactions.value = sampleAcbTransactions();
    await persist();
  }

  return {
    transactions,
    rates,
    list,
    years,
    securities,
    loaded,
    loading,
    loadFailed,
    saveFailed,
    ratesFailed,
    isSample,
    load,
    upsert,
    remove,
    importCsv,
    resetSample,
  };
}
