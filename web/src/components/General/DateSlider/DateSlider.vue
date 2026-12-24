<template>
  <div class="select-none" data-testid="date-slider">
    <!-- how much is picked, and quick ranges -->
    <div class="flex flex-wrap items-center justify-between gap-3">
      <p class="text-sm text-slate-400">
        <span class="font-semibold text-white tabular-nums" data-testid="date-slider-length">{{
          rangeLength
        }}</span>
        {{ rangeLength === 1 ? 'month' : 'months' }}
        <span class="hidden sm:inline">· {{ startLabel }} to {{ endLabel }}</span>
      </p>

      <div
        class="buttons inline-flex rounded-lg bg-white/5 p-1 ring-1 ring-white/10"
        role="group"
        aria-label="Quick date ranges"
      >
        <button
          v-for="preset in presets"
          :key="preset.label"
          type="button"
          class="rounded-md px-3 py-1 text-sm font-medium transition disabled:cursor-not-allowed disabled:text-slate-600"
          :class="
            isActive(preset.months)
              ? 'bg-blue-400 text-slate-950 shadow-sm'
              : 'text-slate-300 enabled:hover:bg-white/10 enabled:hover:text-white'
          "
          :aria-pressed="isActive(preset.months)"
          :disabled="!fits(preset.months)"
          :title="fits(preset.months) ? undefined : `This plan has less than ${preset.long} of history`"
          @click="setMonths(preset.months)"
        >
          {{ preset.label }}
        </button>
      </div>
    </div>

    <!-- the track: press anywhere on it to move the nearer handle there, or drag a handle -->
    <div class="mt-5 px-2.5">
      <div
        ref="track"
        class="relative h-6 cursor-pointer touch-none"
        @pointerdown="onPointerDown"
        @pointermove="onPointerMove"
        @pointerup="onPointerUp"
        @pointercancel="onPointerUp"
      >
        <div class="absolute inset-x-0 top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-white/10"></div>
        <div
          class="absolute top-1/2 h-1.5 -translate-y-1/2 rounded-full bg-linear-to-r from-blue-400 to-blue-300"
          :style="{ left: `${percent(startIndex)}%`, width: `${percent(endIndex) - percent(startIndex)}%` }"
        ></div>

        <div
          v-for="handle in handles"
          :key="handle.side"
          :id="handle.id"
          role="slider"
          tabindex="0"
          class="absolute top-1/2 h-5 w-5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-white shadow-md shadow-black/40 ring-4 transition-[box-shadow,scale] outline-none focus-visible:ring-blue-300"
          :class="
            dragging === handle.side
              ? 'scale-110 ring-blue-400/60'
              : 'ring-blue-400/30 hover:ring-blue-400/50'
          "
          :style="{ left: `${percent(handle.index)}%` }"
          :aria-label="handle.label"
          :aria-valuemin="0"
          :aria-valuemax="last"
          :aria-valuenow="handle.index"
          :aria-valuetext="valueText(handle.index)"
          @keydown="onKeydown($event, handle.side)"
        ></div>
      </div>

      <!-- year marks (or a few months, on a short plan) -->
      <div class="relative mt-1 h-5 text-xs text-slate-500 tabular-nums" aria-hidden="true">
        <div
          v-for="mark in marks"
          :key="mark.index"
          class="absolute top-0 flex flex-col whitespace-nowrap"
          :class="mark.align"
          :style="{ left: `${percent(mark.index)}%` }"
        >
          <span class="h-1 w-px bg-white/20" :class="{ 'mx-auto': mark.centred }"></span>
          <span :class="{ 'font-semibold text-slate-200': inRange(mark.index) }">{{ mark.text }}</span>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { formatDate } from '@/services/helper';
import type { DateRangeIndices } from '@/types';

type Props = {
  dates: string[];
  selectedStartIndex: number;
  selectedEndIndex: number;
  /** No longer needed (the slider sizes itself with percentages); kept so callers don't change. */
  visible?: boolean;
};

type Side = 'start' | 'end';

const props = withDefaults(defineProps<Props>(), { dates: () => [], visible: false });

const emit = defineEmits<{ dateSelected: [range: DateRangeIndices] }>();

const presets = [
  { label: '3M', months: 3, long: 'three months' },
  { label: '6M', months: 6, long: 'six months' },
  { label: '1Y', months: 12, long: 'a year' },
  { label: 'All Time', months: undefined, long: '' },
];

const last = computed(() => Math.max(props.dates.length - 1, 0));
// The handles stay at least three months apart, as they always have, unless the plan is shorter than that
const minGap = computed(() => Math.min(3, last.value));

const startIndex = ref(props.selectedStartIndex);
const endIndex = ref(props.selectedEndIndex);

watch(
  () => [props.selectedStartIndex, props.selectedEndIndex] as const,
  ([start, end]) => {
    startIndex.value = start;
    endIndex.value = end;
  },
);

watch([startIndex, endIndex], () =>
  emit('dateSelected', { startIndex: startIndex.value, endIndex: endIndex.value }),
);

const handleIds: Record<Side, string> = { start: 'left-slider-item', end: 'right-slider-item' };

const handles = computed(() => [
  { side: 'start' as Side, id: handleIds.start, index: startIndex.value, label: 'Start month' },
  { side: 'end' as Side, id: handleIds.end, index: endIndex.value, label: 'End month' },
]);

const valueText = (index: number) => (props.dates[index] ? formatDate(props.dates[index]) : '');
const rangeLength = computed(() => endIndex.value - startIndex.value + 1);
const startLabel = computed(() => valueText(startIndex.value));
const endLabel = computed(() => valueText(endIndex.value));

function percent(index: number) {
  return last.value === 0 ? 0 : (index / last.value) * 100;
}

function inRange(index: number) {
  return index >= startIndex.value && index <= endIndex.value;
}

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function moveHandle(side: Side, index: number) {
  if (side === 'start') startIndex.value = clamp(index, 0, endIndex.value - minGap.value);
  else endIndex.value = clamp(index, startIndex.value + minGap.value, last.value);
}

// Presets

/** A preset fits when the plan has at least that many months before its last one. */
function fits(months?: number) {
  return months === undefined || months <= last.value;
}

function isActive(months?: number) {
  // a preset that doesn't fit the plan is never the picked one, even when its range would match All Time
  if (endIndex.value !== last.value || !fits(months)) return false;
  return startIndex.value === (months === undefined ? 0 : Math.max(last.value - months, 0));
}

function setMonths(months?: number) {
  // A plan with less history than the preset starts at its first month, not before it
  startIndex.value = months === undefined ? 0 : Math.max(last.value - months, 0);
  endIndex.value = last.value;
}

// Dragging, with a mouse, a pen or a finger

const track = ref<HTMLElement | null>(null);
const dragging = ref<Side | null>(null);

function indexAt(clientX: number) {
  const rect = track.value?.getBoundingClientRect();
  if (!rect || rect.width === 0) return 0;
  return Math.round(clamp((clientX - rect.left) / rect.width, 0, 1) * last.value);
}

function onPointerDown(event: PointerEvent) {
  if (last.value === 0) return;
  const index = indexAt(event.clientX);
  const target = event.target as HTMLElement;

  let side: Side;
  if (target.id === handleIds.start) side = 'start';
  else if (target.id === handleIds.end) side = 'end';
  else if (index <= startIndex.value) side = 'start';
  else if (index >= endIndex.value) side = 'end';
  else side = index - startIndex.value <= endIndex.value - index ? 'start' : 'end';

  event.preventDefault();
  dragging.value = side;
  track.value?.setPointerCapture?.(event.pointerId);
  document.getElementById(handleIds[side])?.focus({ preventScroll: true });
  moveHandle(side, index);
}

function onPointerMove(event: PointerEvent) {
  if (dragging.value) moveHandle(dragging.value, indexAt(event.clientX));
}

function onPointerUp(event: PointerEvent) {
  dragging.value = null;
  if (track.value?.hasPointerCapture?.(event.pointerId)) track.value.releasePointerCapture(event.pointerId);
}

// Keyboard: arrows move a month, Page Up and Down a year, Home and End to either end
const keySteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -12,
  PageUp: 12,
};

function onKeydown(event: KeyboardEvent, side: Side) {
  const current = side === 'start' ? startIndex.value : endIndex.value;
  let index: number;
  if (event.key === 'Home') index = 0;
  else if (event.key === 'End') index = last.value;
  else if (keySteps[event.key] !== undefined) index = current + keySteps[event.key];
  else return;
  event.preventDefault();
  moveHandle(side, index);
}

// Marks under the track: each January, at most six of them; a short plan gets its first, middle and last month

const marks = computed(() => {
  const januaries = props.dates
    .map((date, index) => ({ date, index }))
    .filter(({ date }) => date.substring(5, 7) === '01');

  let picked: { index: number; text: string }[];
  if (januaries.length >= 2) {
    const step = Math.ceil(januaries.length / 6);
    picked = januaries
      .filter((_, i) => i % step === 0)
      .map(({ date, index }) => ({ index, text: date.substring(0, 4) }));
  } else {
    picked = [...new Set([0, Math.round(last.value / 2), last.value])]
      .filter(index => props.dates[index])
      .map(index => ({ index, text: formatDate(props.dates[index]) }));
  }

  // marks near the ends line up with the edge, so their text stays inside the slider
  return picked.map(mark => {
    const at = percent(mark.index);
    const align = at < 6 ? '' : at > 94 ? '-translate-x-full items-end' : '-translate-x-1/2';
    return { ...mark, align, centred: align === '-translate-x-1/2' };
  });
});
</script>
