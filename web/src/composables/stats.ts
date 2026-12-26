import { computed, reactive } from 'vue';
import useBackend from '@/composables/backend';
import useSession from '@/composables/session';
import { BackendType } from './types';
import { StatsApi } from '@/api/StatsApi';
import { generateStats, sampleStatsSettings } from '@/api/DummyStats';
import { samplePlans } from './DummyBackend';
import { newSeed } from '@/api/random';
import { wait } from '@/services/helper';
import { accountGroups, emptyStatsSettings } from '@/services/stats';
import type { StatsData, StatsSettings } from '@/statsTypes';

/**
 * The stats page's data and settings, kept by backend and plan. The monthly totals stay in memory only (they
 * are reloaded each visit, like YNAB itself); settings are saved on the user's account.
 */
interface State {
  data: Record<string, StatsData>;
  settings: Record<string, StatsSettings>;
  loading: Record<string, boolean>;
  failed: Record<string, boolean>;
  /** Keys whose sample data has loaded once this visit; loading again (Randomize) uses a new seed. */
  seeded: Record<string, boolean>;
  saveFailed: boolean;
}

const state = reactive<State>({
  data: {},
  settings: {},
  loading: {},
  failed: {},
  seeded: {},
  saveFailed: false,
});

let api: { token: string; client: StatsApi } | null = null;
function client() {
  const { getToken } = useSession();
  const token = getToken.value ?? '';
  if (api === null || api.token !== token) api = { token, client: new StatsApi(token) };
  return api.client;
}

export default function useStats() {
  const { activeBackend, activeBackendType } = useBackend();

  const budgetId = computed(() => activeBackend.value.selectedBudgetId.value);
  const key = computed(() => `${activeBackendType.value}:${budgetId.value ?? ''}`);
  const isDummy = computed(() => activeBackendType.value === BackendType.dummy);

  const data = computed(() => state.data[key.value]);
  const settings = computed(() => state.settings[key.value] ?? emptyStatsSettings());
  const loaded = computed(() => data.value !== undefined);
  const loading = computed(() => state.loading[key.value] === true);
  const failed = computed(() => state.failed[key.value] === true);
  const saveFailed = computed(() => state.saveFailed);

  /** Account groups, taking the contribution room page's account types into account when it has loaded. */
  const groups = computed(() =>
    accountGroups(
      data.value?.accounts ?? [],
      settings.value,
      activeBackend.value.roomSettings.value?.accountTypes,
    ),
  );

  async function load() {
    const id = budgetId.value;
    const k = key.value;
    if (!id || state.loading[k]) return;
    state.loading[k] = true;
    state.failed[k] = false;
    try {
      if (isDummy.value) {
        await wait(800);
        const plan = samplePlans.find(plan => plan.id === id) ?? samplePlans[0];
        const seed = state.seeded[k] ? newSeed() : plan.seed;
        state.seeded[k] = true;
        state.data[k] = generateStats(seed, plan.months, plan.profile);
        if (!state.settings[k]) state.settings[k] = sampleStatsSettings(plan.profile);
      } else {
        const [stats, saved] = await Promise.all([client().getStats(id), client().getSettings(id)]);
        state.data[k] = stats;
        if (saved) state.settings[k] = saved;
      }
    } catch (e) {
      console.error(e);
      state.failed[k] = true;
    } finally {
      state.loading[k] = false;
    }
  }

  /** Saves a change straight away here, then on the user's account. */
  async function save(changes: Partial<StatsSettings>) {
    const id = budgetId.value;
    if (!id) return;
    const next: StatsSettings = JSON.parse(JSON.stringify({ ...settings.value, ...changes }));
    state.settings[key.value] = next;
    if (isDummy.value) return;
    try {
      await client().putSettings(id, next);
      state.saveFailed = false;
    } catch (e) {
      console.warn('Could not save stats settings to the account', e);
      state.saveFailed = true;
    }
  }

  const reloadText = computed(() => (isDummy.value ? 'Randomize Dummy Data' : 'Refresh'));

  return { data, settings, groups, loaded, loading, failed, saveFailed, isDummy, reloadText, load, save };
}
