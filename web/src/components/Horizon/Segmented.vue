<template>
  <div ref="root" class="seg" role="group" :aria-label="label">
    <span
      class="thumb"
      :class="{ shown: thumb.width > 0, still }"
      :style="{ width: `${thumb.width}px`, transform: `translateX(${thumb.left}px)` }"
      aria-hidden="true"
    ></span>
    <button
      v-for="option in options"
      :key="option.value"
      :ref="el => setButton(option.value, el)"
      type="button"
      :aria-pressed="option.value === modelValue"
      :disabled="option.disabled"
      :title="option.title"
      @click="$emit('update:modelValue', option.value)"
    >
      {{ option.label }}
    </button>
  </div>
</template>

<script setup lang="ts">
import { nextTick, onBeforeUnmount, onMounted, reactive, ref, watch } from 'vue';

// Horizon's segmented control: a row of choices with one sliding thumb under the picked one. When nothing is
// picked (a range dragged by hand, say) the thumb fades out where it was.
export type SegmentedOption = { label: string; value: string; disabled?: boolean; title?: string };

const props = defineProps<{ options: SegmentedOption[]; modelValue?: string; label: string }>();
defineEmits<{ 'update:modelValue': [value: string] }>();

const root = ref<HTMLElement | null>(null);
const buttons = new Map<string, HTMLElement>();
const setButton = (value: string, el: unknown) => {
  if (el instanceof HTMLElement) buttons.set(value, el);
  else buttons.delete(value);
};

const thumb = reactive({ left: 0, width: 0 });
// the first placement doesn't slide in from the left edge
const still = ref(true);

function place() {
  const button = props.modelValue === undefined ? undefined : buttons.get(props.modelValue);
  if (!button) {
    thumb.width = 0;
    return;
  }
  thumb.left = button.offsetLeft;
  thumb.width = button.offsetWidth;
}

watch(
  () => [props.modelValue, props.options.map(o => o.label).join()],
  async () => {
    await nextTick();
    place();
  },
);

let observer: ResizeObserver | undefined;
onMounted(async () => {
  await nextTick();
  place();
  requestAnimationFrame(() => (still.value = false));
  if (typeof ResizeObserver !== 'undefined' && root.value) {
    observer = new ResizeObserver(place);
    observer.observe(root.value);
  }
});
onBeforeUnmount(() => observer?.disconnect());
</script>

<style scoped>
.seg {
  position: relative;
  display: inline-flex;
  padding: 3px;
  border-radius: 10px;
  background: var(--hz-s1);
  box-shadow: inset 0 0 0 1px var(--hz-line);
}
.seg button {
  position: relative;
  z-index: 1;
  height: 28px;
  padding: 0 12px;
  border-radius: 7px;
  font-size: 13px;
  font-weight: 500;
  color: var(--hz-ink3);
  transition: color var(--hz-fast) var(--hz-ease);
}
.seg button:enabled:hover {
  color: var(--hz-ink2);
}
.seg button[aria-pressed='true'] {
  color: var(--hz-ink);
}
.seg button:disabled {
  color: #4a4946;
  cursor: not-allowed;
}
.thumb {
  position: absolute;
  top: 3px;
  bottom: 3px;
  left: 0;
  border-radius: 7px;
  background: var(--hz-s3);
  box-shadow:
    inset 0 1px 0 rgb(255 255 255 / 0.07),
    0 0 0 1px var(--hz-line);
  opacity: 0;
  transition:
    transform 320ms var(--hz-ease),
    opacity 200ms var(--hz-ease);
}
.thumb.shown {
  opacity: 1;
}
.thumb.still {
  transition: none;
}
@media (prefers-reduced-motion: reduce) {
  .thumb {
    transition: opacity 200ms linear;
  }
}
</style>
