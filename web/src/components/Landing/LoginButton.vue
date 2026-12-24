<template>
  <a
    class="inline-flex items-center justify-center gap-2 rounded-lg bg-blue-400 px-4 py-2.5 font-semibold text-slate-950 shadow-lg shadow-blue-500/20 transition duration-150 hover:bg-blue-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-300"
    :href="href"
  >
    {{ text }}
    <ArrowIcon class="text-lg" aria-hidden="true" />
  </a>
</template>

<script setup lang="ts">
import useSession from '@/composables/session';
import ArrowIcon from '~icons/ri/arrow-right-line';

// Someone with a session goes straight to the app; everyone else signs in with YNAB
const { quickVerify } = useSession();
const signedIn = quickVerify();

const href = signedIn ? '/app' : '/login';
const text = signedIn ? 'Open the app' : 'Log in with YNAB';
</script>
