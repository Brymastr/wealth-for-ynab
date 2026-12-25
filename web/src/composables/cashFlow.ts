import { computed } from 'vue';
import useBackend from '@/composables/backend';
import { BackendType, LoadingStatus } from './types';
import { forecastCashFlow, HORIZONS, type Horizon } from '@/services/cashFlow';

export default function useCashFlow() {
  const { activeBackend, activeBackendType } = useBackend();

  const data = computed(() => activeBackend.value.cashFlow.value);
  const loaded = computed(() => data.value !== undefined);

  const horizon = computed<Horizon>(() => {
    const saved = activeBackend.value.cashFlowSettings.value?.horizon;
    return HORIZONS.find(h => h === saved) ?? 6;
  });
  const includedOneOffIds = computed(
    () => activeBackend.value.cashFlowSettings.value?.includedOneOffIds ?? [],
  );

  // the same seed every time, so the cone doesn't wobble when the page is opened again
  const forecast = computed(() =>
    data.value === undefined
      ? undefined
      : forecastCashFlow(data.value, { horizon: horizon.value, includedOneOffIds: includedOneOffIds.value }),
  );

  const spinLoadingIcon = computed(
    () => activeBackend.value.loadingCashFlowStatus.value === LoadingStatus.loading,
  );

  const reloadText = computed(() =>
    activeBackendType.value === BackendType.dummy ? 'Randomize Dummy Data' : 'Refresh',
  );

  function setHorizon(value: Horizon) {
    activeBackend.value.setCashFlowSettings({ horizon: value, includedOneOffIds: includedOneOffIds.value });
  }

  function toggleOneOff(id: string) {
    const current = includedOneOffIds.value;
    const next = current.includes(id) ? current.filter(other => other !== id) : [...current, id];
    activeBackend.value.setCashFlowSettings({ horizon: horizon.value, includedOneOffIds: next });
  }

  function loadData() {
    return activeBackend.value.loadCashFlow();
  }

  return {
    data,
    loaded,
    horizon,
    forecast,
    spinLoadingIcon,
    reloadText,
    setHorizon,
    toggleOneOff,
    loadData,
  };
}
