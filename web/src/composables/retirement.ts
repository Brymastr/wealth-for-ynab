import { computed, reactive } from 'vue';
import useBackend from '@/composables/backend';
import useSession from '@/composables/session';
import useStats from '@/composables/stats';
import { BackendType } from './types';
import { PlannerApi } from '@/api/PlannerApi';
import { samplePlans } from './DummyBackend';
import {
  MAX_SCENARIOS,
  SIMULATIONS,
  emptyPlannerSettings,
  marketDraws,
  planInputs,
  projectPlan,
  scenarioPreset,
  ynabFigures,
  type PlannerSettings,
  type Scenario,
} from '@/services/retirement';

/**
 * The retirement planner's settings, kept by backend and plan and saved on the user's account. The figures it
 * starts from (balances, saving, spending) come from the Stats page's data, which stays in memory only.
 */
interface State {
  settings: Record<string, PlannerSettings>;
  loading: Record<string, boolean>;
  loaded: Record<string, boolean>;
  failed: Record<string, boolean>;
  saveFailed: boolean;
}

const state = reactive<State>({ settings: {}, loading: {}, loaded: {}, failed: {}, saveFailed: false });

let api: { token: string; client: PlannerApi } | null = null;
function client() {
  const { getToken } = useSession();
  const token = getToken.value ?? '';
  if (api === null || api.token !== token) api = { token, client: new PlannerApi(token) };
  return api.client;
}

// One set of market paths for every plan and scenario, made the first time the page needs it: enough years
// for anyone from 15 to 110.
let draws: Float64Array[] | null = null;
const sharedDraws = () => (draws ??= marketDraws(SIMULATIONS, 96, 20261227));

/** Sample settings for the made-up plans, so /mock shows a whole planner. */
export function samplePlannerSettings(budgetId: string, today = new Date()): PlannerSettings {
  const plan = samplePlans.find(({ id }) => id === budgetId) ?? samplePlans[0];
  // the newest sample plan starts blank, to show the first-visit form
  if (plan.id === 'sample-new') return emptyPlannerSettings();
  const starter = plan.profile === 'starter';
  return {
    ...emptyPlannerSettings(),
    birthYear: today.getFullYear() - (starter ? 29 : 41),
    retireAge: starter ? 60 : 58,
    cpp: { monthly: starter ? 900 : 1100, startAge: 65 },
    oas: { monthly: 740, startAge: 65 },
    scenarios: starter
      ? []
      : [
          {
            id: 'sample-cottage',
            name: 'Buy a cottage',
            on: true,
            changes: [
              { kind: 'cost', amount: 120000, fromAge: 45, toAge: null },
              { kind: 'spending', amount: 400, fromAge: 45, toAge: null },
            ],
          },
          {
            id: 'sample-part-time',
            name: 'Part time at 50',
            on: true,
            changes: [{ kind: 'saving', amount: -1500, fromAge: 50, toAge: null }],
          },
        ],
  };
}

const newId = () => Math.random().toString(36).slice(2, 10);

let saveTimer: ReturnType<typeof setTimeout> | null = null;

export default function useRetirement() {
  const { activeBackend, activeBackendType } = useBackend();
  const stats = useStats();

  const budgetId = computed(() => activeBackend.value.selectedBudgetId.value);
  const key = computed(() => `${activeBackendType.value}:${budgetId.value ?? ''}`);
  const isDummy = computed(() => activeBackendType.value === BackendType.dummy);

  const settings = computed(() => state.settings[key.value] ?? emptyPlannerSettings());
  const settingsLoaded = computed(() => state.loaded[key.value] === true);
  const loaded = computed(() => stats.loaded.value && settingsLoaded.value);
  const loading = computed(() => stats.loading.value || state.loading[key.value] === true);
  const failed = computed(() => stats.failed.value || state.failed[key.value] === true);
  const saveFailed = computed(() => state.saveFailed);

  const figures = computed(() =>
    stats.data.value
      ? ynabFigures(stats.data.value, stats.groups.value, settings.value.includeCash)
      : { startingBalance: 0, monthlySaving: 0, annualSpending: 0, months: 0 },
  );

  const inputs = computed(() => planInputs(settings.value, figures.value));

  const base = computed(() => (inputs.value ? projectPlan(inputs.value, sharedDraws()) : null));

  const compared = computed(() => {
    const plan = inputs.value;
    if (!plan) return [];
    return settings.value.scenarios
      .filter(({ on }) => on)
      .map(scenario => ({ scenario, result: projectPlan(plan, sharedDraws(), scenario) }));
  });

  async function loadSettings() {
    const id = budgetId.value;
    const k = key.value;
    if (!id || state.loading[k]) return;
    state.loading[k] = true;
    state.failed[k] = false;
    try {
      if (isDummy.value) {
        if (!state.settings[k]) state.settings[k] = samplePlannerSettings(id);
      } else {
        const saved = await client().getSettings(id);
        state.settings[k] = { ...emptyPlannerSettings(), ...(saved ?? {}) };
      }
      state.loaded[k] = true;
    } catch (e) {
      console.error(e);
      state.failed[k] = true;
    } finally {
      state.loading[k] = false;
    }
  }

  /** Loads what's missing: the stats data and the saved settings. */
  async function load() {
    const work: Promise<void>[] = [];
    if (!stats.loaded.value && !stats.loading.value) work.push(stats.load());
    if (!settingsLoaded.value) work.push(loadSettings());
    await Promise.all(work);
  }

  /** Refresh: YNAB's figures again (the settings are already here). */
  function reload() {
    return stats.load();
  }

  /** Uses a change here straight away, and saves it on the user's account a moment later. */
  function save(changes: Partial<PlannerSettings>) {
    const id = budgetId.value;
    if (!id) return;
    const k = key.value;
    const next: PlannerSettings = JSON.parse(JSON.stringify({ ...settings.value, ...changes }));
    state.settings[k] = next;
    if (isDummy.value) return;
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(async () => {
      saveTimer = null;
      try {
        await client().putSettings(id, state.settings[k]);
        state.saveFailed = false;
      } catch (e) {
        console.warn('Could not save planner settings to the account', e);
        state.saveFailed = true;
      }
    }, 700);
  }

  function addScenario(preset: Parameters<typeof scenarioPreset>[0]) {
    if (!inputs.value || settings.value.scenarios.length >= MAX_SCENARIOS) return;
    const scenario: Scenario = { id: newId(), ...scenarioPreset(preset, inputs.value) };
    save({ scenarios: [...settings.value.scenarios, scenario] });
  }

  function updateScenario(id: string, changes: Partial<Scenario>) {
    save({
      scenarios: settings.value.scenarios.map(scenario =>
        scenario.id === id ? { ...scenario, ...changes } : scenario,
      ),
    });
  }

  function removeScenario(id: string) {
    save({ scenarios: settings.value.scenarios.filter(scenario => scenario.id !== id) });
  }

  return {
    settings,
    figures,
    inputs,
    base,
    compared,
    loaded,
    loading,
    failed,
    saveFailed,
    isDummy,
    reloadText: stats.reloadText,
    load,
    reload,
    save,
    addScenario,
    updateScenario,
    removeScenario,
  };
}
