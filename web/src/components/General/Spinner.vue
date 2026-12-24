<template>
  <div class="flex h-full flex-col justify-center py-16 text-xl text-slate-400">
    <ReloadIcon id="reload-icon" size="small" class="self-center cursor-wait text-blue-300" :rotate="true">
      <slot></slot>
    </ReloadIcon>
  </div>
</template>

<script setup lang="ts">
import ReloadIcon from '@/components/Icons/ReloadIcon.vue';
</script>
