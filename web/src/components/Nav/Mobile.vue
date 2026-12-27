<template>
  <div class="lg:hidden flex flex-col h-full">
    <!-- top  -->
    <div class="nav-top grid" @click="toggleMobileNav">
      <!-- hamburger -->
      <NavItem class="py-3 h-header w-11 pl-3 text-blue-400" :underline="false" aria-label="Menu"
        ><Logo
      /></NavItem>

      <!-- title -->
      <NavTitle class="h-header" />

      <!-- Ask and Logout sit up here on phones, beside the title -->
      <div class="flex h-header items-center justify-end pr-2" @click.stop>
        <NavItem v-if="hasBudget && features.ask" @clicked="goToAsk" :selected="askSelected">Ask</NavItem>
        <NavItem @clicked="logout">Logout</NavItem>
      </div>
    </div>

    <!-- links: eight don't fit one row on a 360px phone, so they take two rows of four (three rows of three with
         the retirement planner); tablets fit one row -->
    <div
      class="links grid gap-1 px-2 pb-2"
      :class="features.planner ? 'grid-cols-3 sm:grid-cols-9' : 'grid-cols-4 sm:grid-cols-8'"
    >
      <NavItem @clicked="goToSettings" :selected="settingsSelected">Settings</NavItem>
      <NavItem @clicked="goToBudgets" :selected="budgetsSelected">Budgets</NavItem>
      <NavItem @clicked="goToNetWorth" :selected="netWorthSelected">Net Worth</NavItem>
      <NavItem @clicked="goToIncome" :selected="incomeSelected">Income</NavItem>
      <NavItem @clicked="goToRoom" :selected="roomSelected">Room</NavItem>
      <NavItem @clicked="goToForecast" :selected="forecastSelected">Forecast</NavItem>
      <NavItem @clicked="goToGains" :selected="gainsSelected">Gains</NavItem>
      <NavItem @clicked="goToStats" :selected="statsSelected">Stats</NavItem>
      <NavItem v-if="features.planner" @clicked="goToRetirement" :selected="retirementSelected"
        >Retire</NavItem
      >
    </div>

    <!-- nav content: scrolls on its own, since the nav is fixed to the screen -->
    <div class="flex min-h-0 flex-1 flex-col overflow-y-auto overscroll-contain" data-testid="nav-content">
      <Expanded />
    </div>
  </div>
</template>

<script setup lang="ts">
import { features } from '@/features';
import { computed } from 'vue';
import useNav from '@/composables/nav';
import NavTitle from '@/components/Nav/Title.vue';
import NavItem from '@/components/Nav/NavTopItem.vue';
import Expanded from '@/components/Nav/Expanded.vue';
import Logo from '@/assets/logo.vue';
import { useRoute } from 'vue-router';
import useBackend from '@/composables/backend';

const {
  navPage,
  goToSettings,
  goToBudgets,
  goToNetWorth,
  goToIncome,
  goToRoom,
  goToGains,
  goToForecast,
  goToStats,
  goToRetirement,
  goToAsk,
  logout,
  toggleMobileNav,
} = useNav();
const route = useRoute();

const { activeBackend } = useBackend();
const hasBudget = computed(() => activeBackend.value?.isThereASelectedBudget.value);
const askSelected = computed(() => navPage.value === null && route.name === 'Ask');
const retirementSelected = computed(() => navPage.value === null && route.name === 'Retirement');
const settingsSelected = computed(() => navPage.value === 'settings');
const budgetsSelected = computed(() => navPage.value === 'budgets');
const netWorthSelected = computed(() => navPage.value === null && route.name === 'Net Worth');
const incomeSelected = computed(() => navPage.value === null && route.name === 'Income');
const roomSelected = computed(() => navPage.value === null && route.name === 'Contribution Room');
const gainsSelected = computed(() => navPage.value === null && route.name === 'Capital Gains');
const forecastSelected = computed(() => navPage.value === null && route.name === 'Forecast');
const statsSelected = computed(() => navPage.value === null && route.name === 'Stats');
</script>

<style scoped>
@reference '../../assets/styles/index.css';

/* the sides keep their full width and the title shrinks (and cuts off) between them, so it never covers them */
.nav-top {
  grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr);
}

.links > .nav-item {
  @apply px-1 text-center;
}
</style>
