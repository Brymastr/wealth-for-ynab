<template>
  <!-- the Horizon redesign has its own frame: a side rail, or a top bar and bottom tabs on phones -->
  <HorizonShell v-if="isHorizon" />
  <div v-else>
    <!-- main -->
    <main>
      <RouterView class="h-full flex flex-col"></RouterView>
    </main>

    <!-- nav -->
    <Nav />
  </div>
</template>

<script setup lang="ts">
import { RouterView } from 'vue-router';
import Nav from '@/components/Nav/Nav.vue';
import HorizonShell from '@/components/Horizon/Shell.vue';
import useLook from '@/composables/look';

const { isHorizon } = useLook();
</script>

<style>
@reference '../assets/styles/index.css';

html {
  @apply bg-slate-950 text-slate-300 antialiased;
}
</style>
