<template>
  <button
    v-if="underline"
    type="button"
    class="nav-item rounded-md px-3 py-1.5 text-sm font-medium whitespace-nowrap transition focus-visible:outline-2 focus-visible:outline-blue-300"
    :class="selected ? 'bg-white/10 text-white' : 'text-slate-400 hover:bg-white/5 hover:text-white'"
    :aria-current="selected ? 'page' : undefined"
    @click="$emit('clicked')"
  >
    <slot></slot>
  </button>
  <div v-else class="flex cursor-pointer flex-col items-center justify-center" @click="$emit('clicked')">
    <slot></slot>
  </div>
</template>

<script setup lang="ts">
export interface Props {
  selected?: boolean;
  /** A text link, drawn as a pill; false for anything else, like the mobile nav's logo button. */
  underline?: boolean;
}

withDefaults(defineProps<Props>(), {
  selected: false,
  underline: true,
});

defineEmits<{ clicked: [] }>();
</script>
