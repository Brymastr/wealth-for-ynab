<template>
  <div
    class="flex flex-col sm:flex-row items-stretch sm:divide-x-2 divide-blue-400 w-full mx-auto sm:w-min font-thin text-slate-300"
  >
    <!-- left side: stays in view while the list scrolls, so Go is there after picking a plan lower down -->
    <div
      class="sticky top-0 z-10 flex sm:flex-col items-end justify-between sm:justify-start sm:self-start sm:pr-3 pb-3 sm:pb-0 px-3 border-b-2 border-blue-400 sm:border-b-0 bg-slate-950/90 backdrop-blur sm:bg-transparent sm:backdrop-blur-none"
    >
      <div class="flex flex-col sm:items-end">
        <div class="text-5xl sm:text-6xl uppercase leading-none text-white">Budgets</div>
        <p class="text-slate-400">Select a budget to analyze</p>
      </div>
      <!-- small: a small label and icons, so they fit beside the heading on a 360px phone -->
      <div class="flex sm:hidden shrink-0 items-center gap-2">
        <ReloadIcon
          class="text-sm text-slate-400"
          id="reload-budgets-small"
          :rotate="spinLoadingIcon"
          :ready="ready"
          :action="loadBudgets"
          size="small"
          >{{ spinLoadingIcon || !ready ? 'Loading' : '' }}</ReloadIcon
        >

        <ArrowRightCircleIcon
          v-if="selectedBudgetId.value !== null"
          data-testid="budgets-go"
          class="text-white"
          label=""
          :action="go"
          size="small"
        />
      </div>
      <!-- large -->
      <div class="sm:flex-col sm:items-end hidden sm:flex">
        <ReloadIcon
          class="text-3xl -mr-1"
          id="reload-budgets-large"
          :rotate="spinLoadingIcon"
          :ready="ready"
          :action="loadBudgets"
          size="large"
          >{{ spinLoadingIcon || !ready ? 'Loading...' : 'Refresh' }}</ReloadIcon
        >

        <ArrowRightCircleIcon
          v-if="selectedBudgetId.value !== null"
          data-testid="budgets-go"
          class="text-3xl -mr-1"
          label="Go!"
          :action="go"
          size="large"
        />
      </div>
    </div>

    <!-- right side -->
    <div class="pt-3 pb-6 sm:pt-0 sm:pl-3 sm:w-72">
      <div
        class="cursor-pointer transition duration-100 ease-out hover:bg-white/5 rounded-lg p-3"
        v-for="budget in sortedBudgets.value"
        :key="budget.id"
        @click="budgetSelected(budget)"
      >
        <span class="text-3xl leading-none text-white">{{ budget.name }}</span>
        <CircleCheckIcon
          class="pl-2 -mt-2 inline-block text-emerald-400"
          v-if="budget.id === selectedBudgetId.value"
        />
        <p class="pl-5 text-slate-400">Beginning: {{ formatDate(budget.firstMonth) }}</p>
        <p class="pl-5 text-slate-400">Last updated: {{ dateDifFormat(budget.lastModified) }}</p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ReloadIcon from '@/components/Icons/ReloadIcon.vue';
import CircleCheckIcon from '@/components/Icons/CircleCheckIcon.vue';
import ArrowRightCircleIcon from '@/components/Icons/ArrowRightCircleIcon.vue';
import { formatDate, dateDifFormat } from '@/services/helper';
import { computed } from 'vue';
import useBackend from '@/composables/backend';
import { LoadingStatus } from '@/composables/types';

const { activeBackend, budgetSelected } = useBackend();

const spinLoadingIcon = computed(
  () => activeBackend?.value?.loadingBudgetsStatus.value === LoadingStatus.loading,
);
const ready = computed(() => activeBackend.value.loadingBudgetsStatus.value === LoadingStatus.ready);
const selectedBudgetId = computed(() => activeBackend.value.selectedBudgetId);

const emit = defineEmits(['done']);
const go = () => emit('done');

const loadBudgets = activeBackend.value.loadBudgets.bind(activeBackend.value);
const sortedBudgets = computed(() => activeBackend.value.sortedBudgets);
</script>
