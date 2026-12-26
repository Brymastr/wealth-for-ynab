<template>
  <div v-if="isBudgetSelected">
    <HeaderFix />

    <StatsUtilityBar :view="view" />

    <section
      v-if="!loaded && failed"
      class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400"
      data-testid="stats-failed"
    >
      Couldn't load your plan from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="load">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!loaded">Loading YNAB Data...</Spinner>

    <section v-else class="xl:container mx-3 xl:mx-auto py-5" :data-testid="`stats-${view}`">
      <p
        v-if="saveFailed"
        class="mb-5 rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
      >
        Your last change is in use on this page, but I couldn't save it to your account. It'll try again the
        next time you change something.
      </p>
      <component :is="views[view]" />
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue';
import { useRoute } from 'vue-router';
import useBackend from '@/composables/backend';
import useStats from '@/composables/stats';
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import StatsUtilityBar from '@/components/StatsPage/UtilityBar.vue';
import SavingsRate from '@/components/StatsPage/SavingsRate.vue';
import NetWorthMix from '@/components/StatsPage/NetWorthMix.vue';
import SpendingTrends from '@/components/StatsPage/SpendingTrends.vue';
import YearReview from '@/components/StatsPage/YearReview.vue';
import Runway from '@/components/StatsPage/Runway.vue';
import IncomeStability from '@/components/StatsPage/IncomeStability.vue';
import RealNetWorth from '@/components/StatsPage/RealNetWorth.vue';
import DebtPayoff from '@/components/StatsPage/DebtPayoff.vue';
import { STATS_VIEWS, type StatsView } from '@/components/StatsPage/views';

const views = {
  savings: SavingsRate,
  breakdown: NetWorthMix,
  spending: SpendingTrends,
  review: YearReview,
  runway: Runway,
  income: IncomeStability,
  real: RealNetWorth,
  debt: DebtPayoff,
} satisfies Record<StatsView, unknown>;

const route = useRoute();
const view = computed<StatsView>(() => {
  const param = String(route.params.view ?? '');
  return (STATS_VIEWS.find(({ id }) => id === param)?.id ?? 'savings') as StatsView;
});

const { activeBackend } = useBackend();
const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { loaded, loading, failed, saveFailed, load } = useStats();

// load the plan the first time it's opened here, and again when the plan changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, loaded.value] as const,
  ([budgetId, isLoaded]) => {
    if (budgetId && !isLoaded && !loading.value && !failed.value) load();
  },
  { immediate: true },
);
</script>
