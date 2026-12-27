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
const names = ref<Record<string, string>>({});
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

interface BrowserCopy {
  transactions: AcbTransaction[];
  names: Record<string, string>;
}

function browserCopy(key: string): BrowserCopy | null {
  try {
    const raw = localStorage.getItem(`${STORAGE_KEY}:${key}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    // the first version kept only the list
    return Array.isArray(parsed) ? { transactions: parsed, names: {} } : (parsed as BrowserCopy);
  } catch {
    return null;
  }
}

/** Forgets the capital gains trades kept in this browser (each backend's copy) and on the page. */
export function forgetAcb() {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const key = localStorage.key(i);
    if (key?.startsWith(`${STORAGE_KEY}:`)) localStorage.removeItem(key);
  }
  transactions.value = [];
  names.value = {};
  loadedFor.value = null;
  saveFailed.value = false;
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
        const saved = await api().getSaved();
        // a browser copy from before the account had any is sent up so it isn't lost
        const local = browserCopy(key);
        if (saved.transactions.length === 0 && local && local.transactions.length > 0) {
          transactions.value = local.transactions;
          names.value = local.names;
          await persist();
        } else {
          transactions.value = saved.transactions;
          names.value = saved.names;
        }
      } else {
        const local = browserCopy(key);
        transactions.value =
          local?.transactions ?? (key === BackendType.dummy ? sampleAcbTransactions() : []);
        names.value = local?.names ?? {};
      }
      loadedFor.value = key;
    } catch (e) {
      console.error(e);
      const local = browserCopy(key);
      transactions.value = local?.transactions ?? [];
      names.value = local?.names ?? {};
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
    const saved = { transactions: transactions.value, names: names.value };
    localStorage.setItem(`${STORAGE_KEY}:${key}`, JSON.stringify(saved));
    if (key !== BackendType.ynab) return;
    try {
      await api().putSaved(saved);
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

  /** Adds many transactions at once (a Questrade sync), and remembers names picked for symbols. */
  async function addMany(added: AcbTransaction[], pickedNames: Record<string, string> = {}) {
    names.value = { ...names.value, ...pickedNames };
    transactions.value = [...transactions.value, ...added];
    await persist();
    await fillRates();
  }

  async function resetSample() {
    transactions.value = sampleAcbTransactions();
    await persist();
  }

  return {
    transactions,
    names,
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
    addMany,
    resetSample,
    api,
  };
}
