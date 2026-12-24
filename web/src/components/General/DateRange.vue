<template>
  <button
    type="button"
    class="inline-flex h-9 items-center gap-2 rounded-lg bg-white/5 px-3 text-slate-200 ring-1 ring-white/10 transition select-none hover:bg-white/10 hover:text-white focus-visible:outline-2 focus-visible:outline-blue-300"
    :class="{ 'bg-white/10 ring-blue-400/40': open }"
    :aria-expanded="open"
    data-testid="date-range"
  >
    <CalendarIcon class="text-blue-300" aria-hidden="true" />
    <span class="hidden text-slate-400 sm:inline">Date range</span>
    <span class="font-medium tabular-nums">{{ startDate }} – {{ endDate }}</span>
    <ChevronIcon
      class="text-slate-400 transition-transform"
      :class="{ 'rotate-180': open }"
      aria-hidden="true"
    />
  </button>
</template>

<script setup lang="ts">
import { formatDate } from '@/services/helper';
import { computed } from 'vue';
import CalendarIcon from '~icons/ri/calendar-line';
import ChevronIcon from '~icons/ri/arrow-down-s-line';

const props = defineProps<{ dateList: string[]; startIndex: number; endIndex: number; open?: boolean }>();

const startDate = computed(() => formatDate(props.dateList[props.startIndex]));
const endDate = computed(() => formatDate(props.dateList[props.endIndex]));
</script>
