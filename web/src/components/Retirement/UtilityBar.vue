<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap items-center justify-between gap-2 py-2">
        <p class="text-sm text-slate-400">
          In today's dollars, from {{ SIMULATIONS.toLocaleString() }} simulated markets
        </p>
        <RefreshButton id="reload-retirement" :loading="loading" @click="reload">
          {{ loading ? 'Loading...' : reloadText }}
        </RefreshButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import RefreshButton from '@/components/General/RefreshButton.vue';
import useRetirement from '@/composables/retirement';
import { SIMULATIONS } from '@/services/retirement';

const { loading, reloadText, reload } = useRetirement();
</script>
