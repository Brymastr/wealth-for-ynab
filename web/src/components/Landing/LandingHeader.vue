<template>
  <header
    class="mx-auto flex w-full max-w-6xl flex-col items-center gap-6 px-5 pt-10 sm:flex-row sm:justify-between"
  >
    <a href="/" class="text-blue-400" aria-label="Wealth for YNAB home">
      <BrynabLogo v-if="brynab" />
      <Logo v-else leaf />
    </a>

    <nav class="hidden items-center gap-6 sm:flex">
      <a class="font-medium text-slate-300 transition hover:text-white" :href="ynabReferral">New to YNAB?</a>
      <LoginButton />
    </nav>
  </header>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Logo from '@/components/General/Logo.vue';
import BrynabLogo from '@/components/General/BrynabLogo.vue';
import LoginButton from '@/components/Landing/LoginButton.vue';
import useSettings from '@/composables/settings';
import { ynabReferral } from '@/api/constants';

const { state: settings } = useSettings();
const brynab = computed(() => settings.brynab);
</script>
