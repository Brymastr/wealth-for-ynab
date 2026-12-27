<template>
  <Teleport to="body">
    <Transition name="hz-fade">
      <div v-if="open" class="scrim" aria-hidden="true" @click="$emit('close')"></div>
    </Transition>
    <Transition name="hz-sheet">
      <div
        v-if="open"
        ref="panel"
        class="sheet"
        role="dialog"
        aria-modal="true"
        :aria-label="label"
        tabindex="-1"
        @keydown.esc="$emit('close')"
      >
        <button type="button" class="grab" aria-label="Close" @click="$emit('close')"></button>
        <slot></slot>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
import { nextTick, ref, watch } from 'vue';

const props = defineProps<{ open: boolean; label: string }>();
defineEmits<{ close: [] }>();

const panel = ref<HTMLElement | null>(null);
watch(
  () => props.open,
  async open => {
    if (!open) return;
    await nextTick();
    panel.value?.focus();
  },
);
</script>

<style scoped>
.scrim {
  position: fixed;
  inset: 0;
  z-index: 60;
  background: rgb(0 0 0 / 0.55);
}
.sheet {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 61;
  max-height: 85dvh;
  overflow-y: auto;
  padding: 8px 12px calc(20px + env(safe-area-inset-bottom, 0px));
  border-radius: 20px 20px 0 0;
  background: var(--hz-s2);
  box-shadow: 0 -1px 0 var(--hz-line2);
  outline: none;
}
.grab {
  display: block;
  width: 40px;
  height: 5px;
  margin: 4px auto 12px;
  border-radius: 3px;
  background: var(--hz-s3);
}
</style>
