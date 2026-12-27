<template>
  <div v-if="isBudgetSelected">
    <!-- header fix -->
    <HeaderFix />

    <section v-if="!loaded && failed" class="xl:container mx-3 xl:mx-auto py-10 text-lg text-slate-400">
      Couldn't load your accounts from YNAB.
      <button type="button" class="font-medium text-blue-300 underline hover:text-blue-200" @click="load">
        Try again
      </button>
    </section>
    <Spinner v-else-if="!loaded">Loading YNAB Data...</Spinner>

    <template v-else>
      <RoomUtilityBar :accountsOpen="accountsOpen" @toggleAccounts="accountsOpen = !accountsOpen" />

      <section class="grid grid-cols-1 lg:grid-cols-3 gap-5 xl:container py-5 mx-3 xl:mx-auto">
        <p
          v-if="saveFailed"
          class="lg:col-span-3 rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
          data-testid="room-save-failed"
        >
          Your last change is saved in this browser, but I couldn't save it to your account. It'll try again
          the next time you change something.
        </p>

        <AccountTypes v-if="accountsOpen || shownTypes.length === 0" class="lg:col-span-3" />

        <p v-if="shownTypes.length === 0" class="lg:col-span-3 px-1 text-slate-400">
          No account in this plan looks like a TFSA, RRSP or FHSA. Pick yours above to start tracking room.
        </p>

        <RoomCard v-for="type of shownTypes" :key="type" :type="type" />

        <Optimizer v-if="shownTypes.length > 0" class="lg:col-span-3" />

        <YearTable v-if="hasYears" class="lg:col-span-3" />
        <Movements v-if="shownTypes.length > 0" class="lg:col-span-3" />
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';

// Composables
import useBackend from '@/composables/backend';
import useRoom from '@/composables/room';
import { LoadingStatus } from '@/composables/types';

// Components
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import RoomUtilityBar from '@/components/Room/UtilityBar.vue';
import AccountTypes from '@/components/Room/AccountTypes.vue';
import RoomCard from '@/components/Room/RoomCard.vue';
import YearTable from '@/components/Room/YearTable.vue';
import Optimizer from '@/components/Room/Optimizer.vue';
import Movements from '@/components/Room/Movements.vue';

const { activeBackend } = useBackend();

const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { loaded, shownTypes, summaries, saveFailed, loadData } = useRoom();

const accountsOpen = ref(false);
const failed = ref(false);

const hasYears = computed(() =>
  Object.values(summaries.value).some(summary => (summary?.years.length ?? 0) > 0),
);

async function load() {
  failed.value = false;
  await loadData();
  failed.value = !loaded.value;
}

// load the accounts the first time this budget is opened here, and again when the budget changes
watch(
  () => [activeBackend.value.selectedBudgetId.value, loaded.value] as const,
  ([budgetId, isLoaded]) => {
    const idle = activeBackend.value.loadingRegisteredStatus.value !== LoadingStatus.loading;
    if (budgetId && !isLoaded && idle) load();
  },
  { immediate: true },
);
</script>
