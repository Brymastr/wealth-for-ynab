<template>
  <div v-if="isBudgetSelected">
    <!-- header fix -->
    <HeaderFix />

    <section v-if="!loaded && failed" class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400">
      Couldn't load your transactions from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="load">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!loaded || !data || !forecast">Loading YNAB Data...</Spinner>

    <template v-else>
      <CashFlowUtilityBar />
      <CashFlowMainSection :data="data" :forecast="forecast" :horizon="horizon" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

// Composables
import useBackend from '@/composables/backend';
import useCashFlow from '@/composables/cashFlow';
import { LoadingStatus } from '@/composables/types';

// Components
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import CashFlowUtilityBar from '@/components/CashFlow/UtilityBar.vue';
import CashFlowMainSection from '@/components/CashFlow/MainSection.vue';

const { activeBackend } = useBackend();

const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { data, loaded, forecast, horizon, loadData } = useCashFlow();

const failed = ref(false);

async function load() {
  failed.value = false;
  await loadData();
  failed.value = !loaded.value;
}

// load the transactions the first time this budget is opened here, and again when the budget changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, loaded.value] as const,
  ([budgetId, isLoaded]) => {
    const idle = activeBackend.value.loadingCashFlowStatus.value !== LoadingStatus.loading;
    if (budgetId && !isLoaded && idle) load();
  },
  { immediate: true },
);
</script>
