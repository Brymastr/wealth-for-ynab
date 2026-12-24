<template>
  <div v-if="isBudgetSelected">
    <!-- header fix -->
    <HeaderFix />

    <!-- loading replacement for utility bar -->
    <section v-if="!loaded && failed" class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400">
      Couldn't load income from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="load">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!loaded">Loading YNAB Data...</Spinner>

    <template v-else>
      <!-- utility bar -->
      <IncomeUtilityBar />

      <!-- nothing recurring found -->
      <section v-if="sources.length === 0" class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400">
        No recurring income found in this plan yet. A payee shows up here once it has paid into an on-budget
        account at least three times on a steady schedule.
      </section>

      <!-- main section -->
      <IncomeMainSection v-else :summary="summary" :primaryName="primarySource?.payeeName ?? ''" />
    </template>
  </div>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

// Composables
import useBackend from '@/composables/backend';
import useIncome from '@/composables/income';
import { LoadingStatus } from '@/composables/types';

// Components
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import IncomeUtilityBar from '@/components/Income/UtilityBar.vue';
import IncomeMainSection from '@/components/Income/MainSection.vue';

const { activeBackend } = useBackend();

const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { loaded, sources, summary, primarySource, loadData } = useIncome();

const failed = ref(false);

async function load() {
  failed.value = false;
  await loadData();
  failed.value = !loaded.value;
}

// load the income the first time this budget is opened here, and again when the budget changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, loaded.value] as const,
  ([budgetId, isLoaded]) => {
    const idle = activeBackend.value.loadingIncomeStatus.value !== LoadingStatus.loading;
    if (budgetId && !isLoaded && idle) load();
  },
  { immediate: true },
);
</script>
