<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <!-- sources -->
        <div class="flex flex-wrap items-center gap-2 text-sm">
          <span class="text-slate-400">Income from</span>
          <button
            v-for="source of sources"
            :key="source.payeeId"
            type="button"
            class="rounded-full px-3 py-1 font-medium ring-1 transition"
            :class="
              isSelected(source.payeeId)
                ? 'bg-blue-400 text-slate-950 ring-blue-400'
                : 'text-slate-300 ring-white/15 hover:bg-white/5 hover:text-white'
            "
            :aria-pressed="isSelected(source.payeeId)"
            :title="`${source.deposits} deposits, ${cadenceLabel[source.cadence]}`"
            @click="toggleSource(source.payeeId)"
          >
            {{ source.payeeName }}
          </button>
        </div>

        <RefreshButton id="reload-income" :loading="spinLoadingIcon" @click="reload">
          {{ spinLoadingIcon ? 'Loading...' : reloadText }}
        </RefreshButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import useIncome from '@/composables/income';
import RefreshButton from '@/components/General/RefreshButton.vue';
import type { Cadence } from '@/types';

const { sources, selectedSourceIds, toggleSource, loadData, reloadText, spinLoadingIcon } = useIncome();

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
