<template>
  <div v-if="isBudgetSelected">
    <HeaderFix />

    <RetirementUtilityBar />

    <section
      v-if="!loaded && failed"
      class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400"
      data-testid="retirement-failed"
    >
      Couldn't load your plan from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="load">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!loaded">Loading YNAB Data...</Spinner>

    <section v-else class="xl:container mx-3 xl:mx-auto py-5" data-testid="retirement">
      <p
        v-if="saveFailed"
        class="mb-5 rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
      >
        Your last change is in use on this page, but I couldn't save it to your account. It'll try again the
        next time you change something.
      </p>

      <StartForm v-if="!inputs || !base" />

      <div v-else class="grid grid-cols-1 gap-5 lg:grid-cols-3">
        <Summary :base="base" :inputs="inputs" />
        <ProjectionGraph class="lg:col-span-3" :base="base" :compared="compared" />
        <Inputs class="lg:col-span-1" :inputs="inputs" />
        <Scenarios class="lg:col-span-2 lg:self-start" :base="base" :inputs="inputs" :compared="compared" />
        <p class="px-1 text-xs text-slate-500 lg:col-span-3">
          A projection, not advice. It assumes returns like the ones you set, spending that stays the same in
          today's dollars, and doesn't model taxes beyond the average rate on withdrawals.
        </p>
      </div>
    </section>
  </div>
</template>

<script setup lang="ts">
import { watch } from 'vue';
import useBackend from '@/composables/backend';
import useRetirement from '@/composables/retirement';
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import RetirementUtilityBar from '@/components/Retirement/UtilityBar.vue';
import StartForm from '@/components/Retirement/StartForm.vue';
import Summary from '@/components/Retirement/Summary.vue';
import ProjectionGraph from '@/components/Retirement/ProjectionGraph.vue';
import Inputs from '@/components/Retirement/Inputs.vue';
import Scenarios from '@/components/Retirement/Scenarios.vue';

const { activeBackend } = useBackend();
const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { inputs, base, compared, loaded, loading, failed, saveFailed, load } = useRetirement();

// load the plan the first time it's opened here, and again when the plan changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, loaded.value] as const,
  ([budgetId, isLoaded]) => {
    if (budgetId && !isLoaded && !loading.value && !failed.value) load();
  },
  { immediate: true },
);
</script>
