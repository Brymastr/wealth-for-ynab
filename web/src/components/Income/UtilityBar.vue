<template>
  <div class="text-white bg-gray-300">
    <div class="bg-blue-400 min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <!-- sources -->
        <div class="flex flex-wrap items-center gap-2 text-lg">
          <span>Income from</span>
          <button
            v-for="source of sources"
            :key="source.payeeId"
            type="button"
            class="rounded-full border border-white px-3 py-0.5 transition-colors"
            :class="isSelected(source.payeeId) ? 'bg-white text-blue-600' : 'bg-transparent text-white'"
            :title="`${source.deposits} deposits, ${cadenceLabel[source.cadence]}`"
            @click="toggleSource(source.payeeId)"
          >
            {{ source.payeeName }}
          </button>
        </div>

        <ReloadIcon
          class="h-full items-center"
          id="reload-income"
          :rotate="spinLoadingIcon"
          :ready="ready"
          :action="reload"
          size="small"
          >{{ spinLoadingIcon ? 'Loading...' : reloadText }}</ReloadIcon
        >
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import useBackend from '@/composables/backend';
import useIncome from '@/composables/income';
import { LoadingStatus } from '@/composables/types';
import ReloadIcon from '@/components/Icons/ReloadIcon.vue';
import type { Cadence } from '@/types';

const { sources, selectedSourceIds, toggleSource, loadData, reloadText, spinLoadingIcon } = useIncome();
const { activeBackend } = useBackend();

const ready = computed(() => activeBackend.value.loadingIncomeStatus.value === LoadingStatus.ready);

const cadenceLabel: Record<Cadence, string> = {
  weekly: 'weekly',
  biweekly: 'every two weeks',
  semimonthly: 'twice a month',
  monthly: 'monthly',
};

function isSelected(payeeId: string) {
  return selectedSourceIds.value.includes(payeeId);
}

function reload() {
  loadData();
}
</script>
