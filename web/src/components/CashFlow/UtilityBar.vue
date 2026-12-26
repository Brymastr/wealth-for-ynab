<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <div class="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Months ahead">
          <span class="text-slate-400">Look ahead</span>
          <button
            v-for="months of HORIZONS"
            :key="months"
            type="button"
            class="rounded-full px-3 py-1 font-medium ring-1 transition"
            :class="
              horizon === months
                ? 'bg-blue-400 text-slate-950 ring-blue-400'
                : 'text-slate-300 ring-white/15 hover:bg-white/5 hover:text-white'
            "
            :aria-pressed="horizon === months"
            @click="setHorizon(months)"
          >
            {{ months }} months
          </button>
        </div>

        <RefreshButton id="reload-cash-flow" :loading="spinLoadingIcon" @click="loadData">
          {{ spinLoadingIcon ? 'Loading...' : reloadText }}
        </RefreshButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import useCashFlow from '@/composables/cashFlow';
import RefreshButton from '@/components/General/RefreshButton.vue';
import { HORIZONS } from '@/services/cashFlow';

const { horizon, setHorizon, loadData, reloadText, spinLoadingIcon } = useCashFlow();
</script>
