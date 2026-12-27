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

    <!-- links: eight don't fit one row on a 360px phone, so they take two rows of four (three of three with nine,
         two of five with ten); tablets fit one row -->
    <div class="links grid gap-1 px-2 pb-2" :class="linkColumns">
      <NavItem @clicked="goToSettings" :selected="settingsSelected">Settings</NavItem>
      <NavItem @clicked="goToBudgets" :selected="budgetsSelected">Budgets</NavItem>
      <NavItem @clicked="goToNetWorth" :selected="netWorthSelected">Net Worth</NavItem>
      <NavItem @clicked="goToIncome" :selected="incomeSelected">Income</NavItem>
      <NavItem @clicked="goToRoom" :selected="roomSelected">Room</NavItem>
      <NavItem @clicked="goToForecast" :selected="forecastSelected">Forecast</NavItem>
      <NavItem @clicked="goToGains" :selected="gainsSelected">Gains</NavItem>
      <NavItem @clicked="goToStats" :selected="statsSelected">Stats</NavItem>
      <NavItem v-if="features.tax" @clicked="goToTax" :selected="taxSelected">Tax</NavItem>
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
  goToTax,
  goToAsk,
  logout,
  toggleMobileNav,
} = useNav();
const route = useRoute();

const { activeBackend } = useBackend();
const hasBudget = computed(() => activeBackend.value?.isThereASelectedBudget.value);
const askSelected = computed(() => navPage.value === null && route.name === 'Ask');
const taxSelected = computed(() => navPage.value === null && route.name === 'Tax');
// Tailwind needs whole class names, so each count has its own
const linkCount = 8 + (features.planner ? 1 : 0) + (features.tax ? 1 : 0);
const linkColumns =
  linkCount === 10
    ? 'grid-cols-5 sm:grid-cols-10'
    : linkCount === 9
      ? 'grid-cols-3 sm:grid-cols-9'
      : 'grid-cols-4 sm:grid-cols-8';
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
