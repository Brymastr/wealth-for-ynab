<template>
  <div class="bar xl:container xl:mx-auto mx-3" data-testid="range-bar">
    <template v-if="wide">
      <div class="row">
        <p class="what">
          <span class="months">{{ startLabel }} – {{ endLabel }}</span>
          <span class="count" data-testid="range-length">{{ countText }}</span>
        </p>
        <div class="tools">
          <Segmented v-model="preset" :options="options" label="Quick date ranges" />
          <button
            type="button"
            class="refresh"
            :disabled="loading"
            :title="reloadText"
            @click="$emit('reload')"
          >
            <RefreshIcon :class="{ spin: loading }" aria-hidden="true" />
            <span class="sr-only">{{ reloadText }}</span>
          </button>
        </div>
      </div>
      <Timeline v-model="range" :dates="dates" :values="values" />
    </template>

    <div v-else class="row">
      <button
        type="button"
        class="pill"
        data-testid="range-pill"
        :aria-expanded="sheetOpen"
        @click="sheetOpen = true"
      >
        <CalendarIcon aria-hidden="true" />
        <span>{{ startLabel }} – {{ endLabel }}</span>
        <ChevronIcon class="chev" aria-hidden="true" />
      </button>
      <button type="button" class="refresh" :disabled="loading" :title="reloadText" @click="$emit('reload')">
        <RefreshIcon :class="{ spin: loading }" aria-hidden="true" />
        <span class="sr-only">{{ reloadText }}</span>
      </button>
    </div>

    <Sheet v-if="!wide" :open="sheetOpen" label="Date range" @close="sheetOpen = false">
      <div class="sheet">
        <div class="head">
          <h2>Date range</h2>
          <span class="count" data-testid="range-length">{{ countText }}</span>
        </div>
        <p class="months">{{ startLabel }} – {{ endLabel }}</p>
        <Segmented v-model="preset" class="wide-seg" :options="options" label="Quick date ranges" />
        <Timeline v-model="range" :dates="dates" :values="values" size="large" />
        <button type="button" class="done" @click="sheetOpen = false">Done</button>
      </div>
    </Sheet>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { formatDate } from '@/services/helper';
import type { DateRangeIndices } from '@/types';
import CalendarIcon from '~icons/ri/calendar-line';
import ChevronIcon from '~icons/ri/arrow-down-s-line';
import RefreshIcon from '~icons/ri/refresh-line';
import Segmented from './Segmented.vue';
import Timeline from './Timeline.vue';
import Sheet from './Sheet.vue';
import useWide from './useWide';
import useRangeAddress from './useRangeAddress';
import { PRESETS, activePreset, fits, presetRange } from './range';

// The range above a Horizon page: the months picked, presets and the timeline on wide screens; on phones a pill
// that opens a sheet with the same presets and a larger timeline. The range is kept in the address.
const props = defineProps<{
  dates: string[];
  values: number[];
  startIndex: number;
  endIndex: number;
  loading?: boolean;
  reloadText: string;
}>();
const emit = defineEmits<{ range: [range: DateRangeIndices]; reload: [] }>();

const wide = useWide();
const sheetOpen = ref(false);

const dates = computed(() => props.dates);
const range = computed<DateRangeIndices>({
  get: () => ({ startIndex: props.startIndex, endIndex: props.endIndex }),
  set: value => emit('range', value),
});
useRangeAddress(dates, range, value => emit('range', value));

const options = computed(() =>
  PRESETS.map(({ label, months, long }) => ({
    label,
    value: label,
    disabled: !fits(props.dates, months),
    title: fits(props.dates, months) ? undefined : `This plan has less than ${long} of history`,
  })),
);

const preset = computed({
  get: () => activePreset(props.dates, range.value)?.label,
  set: label => {
    const picked = PRESETS.find(p => p.label === label);
    if (picked) range.value = presetRange(props.dates, picked.months);
  },
});

const startLabel = computed(() =>
  props.dates[props.startIndex] ? formatDate(props.dates[props.startIndex]) : '',
);
const endLabel = computed(() => (props.dates[props.endIndex] ? formatDate(props.dates[props.endIndex]) : ''));
const count = computed(() => props.endIndex - props.startIndex + 1);
const countText = computed(() => `${count.value} ${count.value === 1 ? 'month' : 'months'}`);
</script>

<style scoped>
.bar {
  padding-top: 24px;
}
.row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 14px;
}
.what {
  display: flex;
  align-items: baseline;
  gap: 10px;
  margin: 0;
}
.months {
  font-size: 15px;
  font-weight: 500;
  color: var(--hz-ink);
  font-variant-numeric: tabular-nums;
}
.count {
  font-family: var(--font-mono);
  font-size: 12px;
  color: var(--hz-ink3);
  font-variant-numeric: tabular-nums;
}
.tools {
  display: flex;
  align-items: center;
  gap: 8px;
}
.refresh {
  display: inline-grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 10px;
  color: var(--hz-ink3);
  transition: color var(--hz-fast) var(--hz-ease);
}
.refresh:enabled:hover {
  color: var(--hz-ink);
}
.refresh:disabled {
  cursor: wait;
}
.spin {
  animation: hz-spin 900ms linear infinite;
}
@keyframes hz-spin {
  to {
    transform: rotate(360deg);
  }
}
.pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 36px;
  padding: 0 12px;
  border-radius: 999px;
  background: var(--hz-s1);
  box-shadow: inset 0 0 0 1px var(--hz-line);
  font-size: 14px;
  font-weight: 500;
  color: var(--hz-ink);
  font-variant-numeric: tabular-nums;
}
.pill svg {
  color: var(--hz-ink3);
}
.sheet {
  display: flex;
  flex-direction: column;
  gap: 16px;
  padding: 4px 20px 8px;
}
.head {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
}
.head h2 {
  margin: 0;
  font-size: 17px;
  font-weight: 500;
  color: var(--hz-ink);
}
.sheet .months {
  margin: -8px 0 0;
  color: var(--hz-ink2);
}
.sheet .wide-seg {
  display: flex;
}
.sheet .wide-seg :deep(button) {
  flex: 1;
  height: 36px;
}
.done {
  height: 44px;
  border-radius: 12px;
  background: var(--hz-ink);
  color: var(--hz-bg);
  font-weight: 500;
}
@media (prefers-reduced-motion: reduce) {
  .spin {
    animation: none;
  }
}
</style>
