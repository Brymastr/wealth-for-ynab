<template>
  <div class="timeline" :class="[size, { dragging: dragging !== null }]" role="group" aria-label="Timeline">
    <div
      ref="strip"
      class="strip"
      data-testid="timeline"
      @pointerdown="onPointerDown"
      @pointermove="onPointerMove"
      @pointerup="onPointerUp"
      @pointercancel="onPointerUp"
    >
      <!-- the picked months, a lighter band -->
      <div
        class="window"
        :style="{ transform: `translateX(${x(start)}px) scaleX(${x(end) - x(start)})` }"
      ></div>

      <!-- the whole plan's history, brighter inside the range -->
      <div class="plot" aria-hidden="true">
        <svg :viewBox="`0 0 ${Math.max(last, 1)} 100`" preserveAspectRatio="none">
          <defs>
            <clipPath :id="clipId">
              <rect
                x="0"
                y="0"
                width="1"
                height="100"
                :style="{ transform: `translateX(${start}px) scaleX(${end - start})` }"
              />
            </clipPath>
          </defs>
          <path :d="line" class="all" vector-effect="non-scaling-stroke" />
          <path :d="line" class="picked" vector-effect="non-scaling-stroke" :clip-path="`url(#${clipId})`" />
        </svg>
      </div>

      <!-- today: the plan's latest month -->
      <span class="today" :style="{ transform: `translateX(${x(last)}px)` }" aria-hidden="true"></span>

      <div
        v-for="handle in handles"
        :key="handle.side"
        role="slider"
        tabindex="0"
        class="handle"
        :class="{ on: dragging === handle.side }"
        :data-side="handle.side"
        :data-testid="`timeline-${handle.side}`"
        :style="{ transform: `translateX(${x(handle.index)}px)` }"
        :aria-label="handle.label"
        :aria-valuemin="0"
        :aria-valuemax="last"
        :aria-valuenow="handle.index"
        :aria-valuetext="monthLabel(handle.index)"
        @keydown="onKeydown($event, handle.side)"
      ></div>
    </div>

    <!-- year marks (or a few months, on a short plan) -->
    <div class="marks" aria-hidden="true">
      <span
        v-for="mark in marks"
        :key="mark.index"
        :class="{ in: mark.index >= start && mark.index <= end }"
        :style="{ transform: `translateX(${x(mark.index)}px) ${mark.shift}` }"
        >{{ mark.text }}</span
      >
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, useId } from 'vue';
import { formatDate } from '@/services/helper';
import type { DateRangeIndices } from '@/types';
import { minGap } from './range';

// Horizon's timeline: a strip with the plan's whole history, a lighter window over the picked months and two
// handles. Press anywhere to move the nearer handle there, drag inside the window to slide the whole range, or use the
// keys on a handle: arrows for a month, Page Up and Down for a year, Home and End for either end.
type Side = 'start' | 'end';

const props = withDefaults(
  defineProps<{
    dates: string[];
    values: number[];
    modelValue: DateRangeIndices;
    size?: 'normal' | 'large';
  }>(),
  { size: 'normal' },
);
const emit = defineEmits<{ 'update:modelValue': [range: DateRangeIndices] }>();

const clipId = `hz-timeline-${useId()}`;
const last = computed(() => Math.max(props.dates.length - 1, 0));
const gap = computed(() => minGap(props.dates));
const start = computed(() => props.modelValue.startIndex);
const end = computed(() => props.modelValue.endIndex);

// Where a month sits on the strip, in pixels. The plot keeps 10px clear at each end so the handles fit.
const PAD = 10;
const strip = ref<HTMLElement | null>(null);
const width = ref(0);
const x = (index: number) =>
  PAD + (last.value === 0 ? 0 : (index / last.value) * Math.max(width.value - 2 * PAD, 0));

let observer: ResizeObserver | undefined;
const measure = () => (width.value = strip.value?.clientWidth ?? 0);
onMounted(() => {
  measure();
  if (typeof ResizeObserver !== 'undefined' && strip.value) {
    observer = new ResizeObserver(measure);
    observer.observe(strip.value);
  } else window.addEventListener('resize', measure);
});
onBeforeUnmount(() => {
  observer?.disconnect();
  window.removeEventListener('resize', measure);
});

const line = computed(() => {
  const values = props.values;
  if (values.length === 0) return '';
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const y = (v: number) => (84 - ((v - lo) / (hi - lo || 1)) * 68).toFixed(2);
  return values.map((v, i) => `${i ? 'L' : 'M'}${i} ${y(v)}`).join('');
});

const monthLabel = (index: number) => (props.dates[index] ? formatDate(props.dates[index]) : '');

const handles = computed(() => [
  { side: 'start' as Side, index: start.value, label: 'Start month' },
  { side: 'end' as Side, index: end.value, label: 'End month' },
]);

const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);

function set(startIndex: number, endIndex: number) {
  if (startIndex === start.value && endIndex === end.value) return;
  emit('update:modelValue', { startIndex, endIndex });
}

function moveHandle(side: Side, index: number) {
  if (side === 'start') set(clamp(index, 0, end.value - gap.value), end.value);
  else set(start.value, clamp(index, start.value + gap.value, last.value));
}

// Pointer: mouse, pen or finger
const dragging = ref<Side | 'pan' | null>(null);
let panFrom = 0;
let panRange: DateRangeIndices = { startIndex: 0, endIndex: 0 };

function indexAt(clientX: number) {
  const rect = strip.value?.getBoundingClientRect();
  if (!rect || rect.width <= 2 * PAD) return 0;
  return Math.round(clamp((clientX - rect.left - PAD) / (rect.width - 2 * PAD), 0, 1) * last.value);
}

function onPointerDown(event: PointerEvent) {
  if (last.value === 0 || !strip.value) return;
  const rect = strip.value.getBoundingClientRect();
  const at = event.clientX - rect.left;
  const index = indexAt(event.clientX);
  const side = (event.target as HTMLElement).dataset?.side as Side | undefined;
  const near = (i: number) => Math.abs(at - x(i)) <= 16;

  let mode: Side | 'pan';
  if (side) mode = side;
  else if (near(start.value) || near(end.value))
    mode = Math.abs(at - x(start.value)) <= Math.abs(at - x(end.value)) ? 'start' : 'end';
  else if (index > start.value && index < end.value && !(start.value === 0 && end.value === last.value))
    mode = 'pan';
  else if (index <= start.value) mode = 'start';
  else if (index >= end.value) mode = 'end';
  else mode = index - start.value <= end.value - index ? 'start' : 'end';

  event.preventDefault();
  dragging.value = mode;
  strip.value.setPointerCapture?.(event.pointerId);
  if (mode === 'pan') {
    panFrom = index;
    panRange = { ...props.modelValue };
    return;
  }
  strip.value.querySelector<HTMLElement>(`[data-side="${mode}"]`)?.focus({ preventScroll: true });
  moveHandle(mode, index);
}

function onPointerMove(event: PointerEvent) {
  if (!dragging.value) return;
  const index = indexAt(event.clientX);
  if (dragging.value !== 'pan') return moveHandle(dragging.value, index);
  const span = panRange.endIndex - panRange.startIndex;
  const startIndex = clamp(panRange.startIndex + index - panFrom, 0, last.value - span);
  set(startIndex, startIndex + span);
}

function onPointerUp(event: PointerEvent) {
  dragging.value = null;
  if (strip.value?.hasPointerCapture?.(event.pointerId)) strip.value.releasePointerCapture(event.pointerId);
}

const keySteps: Record<string, number> = {
  ArrowLeft: -1,
  ArrowDown: -1,
  ArrowRight: 1,
  ArrowUp: 1,
  PageDown: -12,
  PageUp: 12,
};

function onKeydown(event: KeyboardEvent, side: Side) {
  const current = side === 'start' ? start.value : end.value;
  let index: number;
  if (event.key === 'Home') index = 0;
  else if (event.key === 'End') index = last.value;
  else if (keySteps[event.key] !== undefined) index = current + keySteps[event.key];
  else return;
  event.preventDefault();
  moveHandle(side, index);
}

// Each January, at most six of them; a short plan gets its first, middle and last month
const marks = computed(() => {
  const januaries = props.dates
    .map((date, index) => ({ date, index }))
    .filter(({ date }) => date.substring(5, 7) === '01');

  let picked: { index: number; text: string }[];
  if (januaries.length >= 2) {
    const step = Math.ceil(januaries.length / 6);
    picked = januaries
      .filter((_, i) => i % step === 0)
      .map(({ date, index }) => ({ index, text: date.slice(0, 4) }));
  } else {
    picked = [...new Set([0, Math.round(last.value / 2), last.value])]
      .filter(index => props.dates[index])
      .map(index => ({ index, text: formatDate(props.dates[index]) }));
  }

  // marks near the ends line up with the edge, so their text stays inside the strip
  return picked.map(mark => {
    const at = last.value === 0 ? 0 : mark.index / last.value;
    const shift =
      at < 0.06 ? 'translateX(-10px)' : at > 0.94 ? 'translateX(calc(-100% + 10px))' : 'translateX(-50%)';
    return { ...mark, shift };
  });
});
</script>

<style scoped>
.timeline {
  user-select: none;
}
.strip {
  position: relative;
  height: 56px;
  border-radius: 10px;
  background: var(--hz-s1);
  box-shadow: inset 0 0 0 1px var(--hz-line);
  touch-action: none;
  cursor: pointer;
  overflow: hidden;
}
.large .strip {
  height: 88px;
}
.window {
  position: absolute;
  top: 4px;
  bottom: 4px;
  left: 0;
  width: 1px;
  transform-origin: left center;
  background: rgb(236 233 226 / 0.08);
  transition: transform 360ms var(--hz-ease);
}
.plot {
  position: absolute;
  inset: 0 10px;
  pointer-events: none;
}
.plot svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}
.plot path {
  fill: none;
  stroke-width: 1.5;
  stroke-linejoin: round;
}
.plot .all {
  stroke: rgb(236 233 226 / 0.3);
}
.plot .picked {
  stroke: var(--hz-ink);
}
.plot rect {
  transition: transform 360ms var(--hz-ease);
}
.today {
  position: absolute;
  top: 6px;
  bottom: 6px;
  left: 0;
  width: 1px;
  margin-left: -0.5px;
  background: var(--hz-dawn);
  opacity: 0.55;
  pointer-events: none;
}
.handle {
  position: absolute;
  top: 50%;
  left: -4px;
  width: 8px;
  height: 32px;
  margin-top: -16px;
  border-radius: 4px;
  background: var(--hz-ink);
  box-shadow:
    0 1px 3px rgb(0 0 0 / 0.5),
    0 0 0 3px rgb(236 233 226 / 0);
  cursor: ew-resize;
  outline: none;
  transition:
    transform 360ms var(--hz-ease),
    box-shadow var(--hz-fast) var(--hz-ease);
}
.large .handle {
  left: -7px;
  width: 14px;
  height: 52px;
  margin-top: -26px;
  border-radius: 7px;
}
/* a wider area to grab than the handle shows */
.handle::before {
  content: '';
  position: absolute;
  inset: -10px -12px;
}
.handle:hover,
.handle.on {
  box-shadow:
    0 1px 3px rgb(0 0 0 / 0.5),
    0 0 0 3px rgb(236 233 226 / 0.14);
}
.handle:focus-visible {
  box-shadow:
    0 1px 3px rgb(0 0 0 / 0.5),
    0 0 0 3px rgb(255 143 107 / 0.6);
}
.dragging .handle,
.dragging .window,
.dragging .plot rect {
  transition: none;
}
.marks {
  position: relative;
  height: 20px;
  margin-top: 6px;
  font-family: var(--font-mono, ui-monospace, monospace);
  font-size: 11px;
  color: var(--hz-ink3);
}
.marks span {
  position: absolute;
  top: 0;
  left: 0;
  white-space: nowrap;
  font-variant-numeric: tabular-nums;
}
.marks span.in {
  color: var(--hz-ink2);
}
@media (prefers-reduced-motion: reduce) {
  .handle,
  .window,
  .plot rect {
    transition: none;
  }
}
</style>
