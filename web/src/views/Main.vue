<template>
  <div>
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
</script>

<style>
@reference '../assets/styles/index.css';

html {
  @apply bg-slate-950 text-slate-300 antialiased;
}
</style>
