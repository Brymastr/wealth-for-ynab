<template>
  <div class="sm:hidden flex flex-col h-5/6">
    <!-- top  -->
    <div class="nav-top grid" @click="toggleMobileNav">
      <!-- hamburger -->
      <NavItem class="py-2 h-full w-10 pl-3" :underline="false"><Logo /></NavItem>

      <!-- title -->
      <NavTitle class="h-header" />
    </div>

    <!-- links -->
    <div class="justify-center h-header flex links">
      <NavItem @clicked="goToSettings" :selected="settingsSelected">Settings</NavItem>
      <NavItem @clicked="goToBudgets" :selected="budgetsSelected">Budgets</NavItem>
      <NavItem @clicked="goToNetWorth" :selected="netWorthSelected">Net Worth</NavItem>
      <NavItem @clicked="goToIncome" :selected="incomeSelected">Income</NavItem>
      <NavItem @clicked="logout">Logout</NavItem>
    </div>

    <!-- nav content -->
    <Expanded />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import useNav from '@/composables/nav';
import NavTitle from '@/components/Nav/Title.vue';
import NavItem from '@/components/Nav/NavTopItem.vue';
import Expanded from '@/components/Nav/Expanded.vue';
import Logo from '@/assets/logo.vue';
import { useRoute } from 'vue-router';

const { navPage, goToSettings, goToBudgets, goToNetWorth, goToIncome, logout, toggleMobileNav } = useNav();
const route = useRoute();

const settingsSelected = computed(() => navPage.value === 'settings');
const budgetsSelected = computed(() => navPage.value === 'budgets');
const netWorthSelected = computed(() => navPage.value === null && route.name === 'Net Worth');
const incomeSelected = computed(() => navPage.value === null && route.name === 'Income');
</script>

<style lang="postcss" scoped>
@reference '../../assets/styles/index.css';

.nav-top {
  grid-template-columns: repeat(3, 1fr);
}

.links {
  > div {
    @apply p-2;
  }
}
</style>
