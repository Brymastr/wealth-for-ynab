<template>
  <div class="flex flex-col text-center justify-center text-2xl whitespace-nowrap">
    <div>{{ name }}</div>
    <div
      v-if="isDummy"
      class="text-xs uppercase tracking-widest text-blue-400 leading-none"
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
