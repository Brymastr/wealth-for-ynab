<template>
  <div class="parent flex flex-col justify-center items-center cursor-pointer h-full">
    <slot></slot>
    <div class="underline transition-all duration-200" :class="[underlineColor, { selected }]"></div>
  </div>
</template>

<script lang="ts" setup>
import { computed, withDefaults } from 'vue';

export interface Props {
  selected?: boolean;
  color?: string;
  level?: string;
}

const props = withDefaults(defineProps<Props>(), {
  selected: false,
  color: 'gray',
  level: '800',
});

// Tailwind only generates classes it can find written out in full in the
// source, so a class built at runtime like `bg-${color}-${level}` is never
// generated. List every colour used here in full.
const underlineColors: Record<string, string> = {
  'gray-800': 'bg-gray-800',
  'green-400': 'bg-green-400',
};

const underlineColor = computed(
  () => underlineColors[`${props.color}-${props.level}`] ?? underlineColors['gray-800'],
);
</script>

<style scoped>
.underline {
  width: 0;
  height: 2px;
}

.parent:hover > .underline,
.selected {
  width: 100%;
}
</style>
