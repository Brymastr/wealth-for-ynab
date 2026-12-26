<template>
  <div
    class="flex min-w-0 flex-col items-center justify-center text-center text-base font-semibold whitespace-nowrap text-white"
  >
    <div class="max-w-full truncate">{{ name }}</div>
    <div
      v-if="isDummy"
      class="mt-0.5 rounded-full bg-blue-400/10 px-2 py-px text-[10px] leading-tight font-semibold tracking-widest text-blue-300 uppercase"
      data-testid="mock-badge"
    >
      Mock data
    </div>
  </div>
</template>

<script setup lang="ts">
import useBackend from '@/composables/backend';
import { BackendType } from '@/composables/types';
import { computed } from 'vue';

const { activeBackend, activeBackendType } = useBackend();
const name = computed(() => activeBackend.value.selectedBudgetName.value);
// Made-up numbers always say so, so nobody mistakes them for a real plan.
const isDummy = computed(() => activeBackendType.value === BackendType.dummy);
</script>
