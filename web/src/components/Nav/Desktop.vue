<template>
  <div class="nav-parent xl:container h-full hidden lg:grid mx-3 xl:mx-auto">
    <!-- left side -->
    <div class="justify-start h-header flex items-center gap-1" :class="{ invisible: hideLeftSide }">
      <NavItem @clicked="goToSettings" :selected="settingsSelected">Settings</NavItem>
      <NavItem @clicked="goToBudgets" :selected="budgetsSelected">Budgets</NavItem>
      <NavItem v-if="!hideLeftSide && features.ask" @clicked="goToAsk" :selected="askSelected">Ask</NavItem>
    </div>

    <!-- title -->
    <Title class="h-header" :class="{ invisible: hideTitle }" />

    <!-- right side -->
    <div class="justify-end h-header flex items-center gap-1">
      <NavItem v-if="!hideLeftSide" @clicked="goToNetWorth" :selected="netWorthSelected">Net Worth</NavItem>
      <NavItem v-if="!hideLeftSide" @clicked="goToIncome" :selected="incomeSelected">Income</NavItem>
      <NavItem v-if="!hideLeftSide" @clicked="goToRoom" :selected="roomSelected"
        ><span class="hidden xl:inline">Contribution </span>Room</NavItem
      >
      <NavItem v-if="!hideLeftSide" @clicked="goToGains" :selected="gainsSelected"
        ><span class="hidden xl:inline">Capital </span>Gains</NavItem
      >
      <NavItem v-if="!hideLeftSide && features.tax" @clicked="goToTax" :selected="taxSelected">Tax</NavItem>
      <NavItem v-if="!hideLeftSide" @clicked="goToStats" :selected="statsSelected">Stats</NavItem>
      <NavItem v-if="!hideLeftSide" @clicked="goToForecast" :selected="forecastSelected">Forecast</NavItem>
      <NavItem
        v-if="!hideLeftSide && features.planner"
        @clicked="goToRetirement"
        :selected="retirementSelected"
        >Retire<span class="hidden xl:inline">ment</span></NavItem
      >
      <NavItem @clicked="logout">Logout</NavItem>
    </div>

    <!-- nav content: scrolls on its own, since the nav is fixed to the screen -->
    <div
      class="col-span-3 flex min-h-0 flex-col overflow-y-auto overscroll-contain"
      data-testid="nav-content"
    >
      <Expanded />
    </div>
  </div>
</template>

<script setup lang="ts">
import { features } from '@/features';
import { computed } from 'vue';
import useNav from '@/composables/nav';

// Components
import Expanded from '@/components/Nav/Expanded.vue';
import Title from '@/components/Nav/Title.vue';
import NavItem from '@/components/Nav/NavTopItem.vue';
import useBackend from '@/composables/backend';
import { useRoute } from 'vue-router';

const {
  navPage,
  goToSettings,
  goToBudgets,
  goToNetWorth,
  goToIncome,
  goToRoom,
  goToGains,
  goToStats,
  goToForecast,
  goToRetirement,
  goToTax,
  goToAsk,
  logout,
} = useNav();
const route = useRoute();
const { activeBackend } = useBackend();

const hideTitle = computed(() => navPage.value !== null);
const hideLeftSide = computed(() => !activeBackend.value?.isThereASelectedBudget.value);
const settingsSelected = computed(() => navPage.value === 'settings');
const budgetsSelected = computed(() => navPage.value === 'budgets');
const netWorthSelected = computed(() => navPage.value === null && route.name === 'Net Worth');
const incomeSelected = computed(() => navPage.value === null && route.name === 'Income');
const roomSelected = computed(() => navPage.value === null && route.name === 'Contribution Room');
const gainsSelected = computed(() => navPage.value === null && route.name === 'Capital Gains');
const statsSelected = computed(() => navPage.value === null && route.name === 'Stats');
const forecastSelected = computed(() => navPage.value === null && route.name === 'Forecast');
const askSelected = computed(() => navPage.value === null && route.name === 'Ask');
const taxSelected = computed(() => navPage.value === null && route.name === 'Tax');
const retirementSelected = computed(() => navPage.value === null && route.name === 'Retirement');
</script>

<style scoped>
@reference '../../assets/styles/index.css';

/* the link groups keep their full width and the title shrinks (and cuts off) between them; with three equal
   columns the right-hand links spilled over the title and the left-hand links on screens under about 1200px */
.nav-parent {
  grid-template-columns: minmax(max-content, 1fr) minmax(0, auto) minmax(max-content, 1fr);
  grid-template-rows: min-content minmax(0, 1fr);
}
</style>
