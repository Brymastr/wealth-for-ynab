<template>
  <button
    type="button"
    class="inline-flex h-9 items-center gap-2 rounded-lg px-3 text-sm font-medium text-slate-300 transition hover:bg-white/5 hover:text-white disabled:cursor-wait disabled:hover:bg-transparent"
    :disabled="loading"
  >
    <RefreshIcon class="text-base" :class="{ 'animate-spin': loading }" aria-hidden="true" />
    <span class="hidden sm:inline"><slot></slot></span>
  </button>
</template>

<script setup lang="ts">
import RefreshIcon from '~icons/ri/refresh-line';

defineProps<{ loading?: boolean }>();
</script>
