<template>
  <input
    v-model="text"
    class="w-full rounded-lg bg-white/5 px-3 py-2 text-white tabular-nums ring-1 ring-white/10 outline-none placeholder:text-slate-500 focus:ring-blue-400"
    :inputmode="props.decimals ? 'decimal' : 'numeric'"
    :placeholder="props.placeholder"
    :aria-label="props.label"
    @change="commit"
    @keydown.enter="commit"
  />
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';

// A number box that hands its value over when the user leaves it or presses Enter, so the plan isn't rerun on
// every key. An empty box gives null, which means "use the figure from YNAB" where the field allows it.
const props = defineProps<{
  modelValue: number | null;
  label: string;
  placeholder?: string;
  /** Allow decimals (percents); dollars and ages are whole. */
  decimals?: boolean;
  min?: number;
  max?: number;
  /** Leave the box empty to get null. */
  nullable?: boolean;
}>();
const emit = defineEmits<{ 'update:modelValue': [value: number | null] }>();

const show = (value: number | null) => (value === null ? '' : String(value));
const text = ref(show(props.modelValue));
watch(
  () => props.modelValue,
  value => (text.value = show(value)),
);

function commit() {
  const cleaned = text.value.replace(/[$,%\s]/g, '');
  if (cleaned === '') {
    if (props.nullable) emit('update:modelValue', null);
    else text.value = show(props.modelValue);
    return;
  }
  let value = Number(cleaned);
  if (!Number.isFinite(value)) {
    text.value = show(props.modelValue);
    return;
  }
  value = props.decimals ? Math.round(value * 10) / 10 : Math.round(value);
  if (props.min !== undefined) value = Math.max(props.min, value);
  if (props.max !== undefined) value = Math.min(props.max, value);
  text.value = show(value);
  if (value !== props.modelValue) emit('update:modelValue', value);
}
</script>
