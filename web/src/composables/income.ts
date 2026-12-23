import { computed } from 'vue';
import useBackend from '@/composables/backend';
import { BackendType, LoadingStatus } from './types';
import { classifyIncome, detectIncomeSources, summarizeIncome } from '@/services/income';

export default function useIncome() {
  const { activeBackend, activeBackendType } = useBackend();

  const income = computed(() => activeBackend.value.income.value);

  /** Payees that pay on a steady schedule, biggest first. */
  const sources = computed(() => detectIncomeSources(income.value ?? []));

  /** The sources the user picked, or the biggest one when they haven't picked any yet. */
  const selectedSourceIds = computed(() => {
    const known = new Set(sources.value.map(({ payeeId }) => payeeId));
    const saved = (activeBackend.value.selectedIncomeSourceIds.value ?? []).filter(id => known.has(id));
    if (saved.length > 0) return saved;
    return sources.value.length > 0 ? [sources.value[0].payeeId] : [];
  });

  const selectedSources = computed(() =>
    sources.value.filter(({ payeeId }) => selectedSourceIds.value.includes(payeeId)),
  );

  const deposits = computed(() =>
    selectedSources.value.flatMap(source => classifyIncome(income.value ?? [], source)),
  );

  /** The biggest picked source: paycheque counts, averages and the paycheque line come from it. */
  const primarySource = computed(() => selectedSources.value[0] ?? null);

  const summary = computed(() =>
    summarizeIncome(deposits.value, new Date(), primarySource.value?.payeeId ?? null),
  );

  const loaded = computed(() => income.value !== undefined);

  const spinLoadingIcon = computed(
    () => activeBackend.value.loadingIncomeStatus.value === LoadingStatus.loading,
  );

  const reloadText = computed(() =>
    activeBackendType.value === BackendType.dummy ? 'Randomize Dummy Data' : 'Refresh',
  );

  function toggleSource(payeeId: string) {
    const current = selectedSourceIds.value;
    const next = current.includes(payeeId) ? current.filter(id => id !== payeeId) : [...current, payeeId];
    // keep at least one source picked
    if (next.length === 0) return;
    activeBackend.value.setSelectedIncomeSources(next);
  }

  function loadData() {
    return activeBackend.value.loadIncome();
  }

  return {
    income,
    sources,
    selectedSourceIds,
    selectedSources,
    primarySource,
    deposits,
    summary,
    loaded,
    spinLoadingIcon,
    reloadText,
    toggleSource,
    loadData,
  };
}
