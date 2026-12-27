<template>
  <div v-if="isBudgetSelected">
    <!-- header fix -->
    <HeaderFix />

    <!-- loading replacement for utility bar -->
    <Spinner v-if="!ready">Loading YNAB Data...</Spinner>

    <!-- the range: Horizon's timeline, or the current look's utility bar -->
    <HorizonRangeBar
      v-if="ready && isHorizon"
      :dates="dateList as string[]"
      :values="worths"
      :startIndex="startIndex as number"
      :endIndex="endIndex as number"
      :loading="spinLoadingIcon"
      :reloadText="reloadText"
      @range="setDateRange"
      @reload="loadData"
    />
    <NetWorthUtilityBar
      v-else-if="ready"
      :dateList="dateList as string[]"
      :startIndex="startIndex as number"
      :endIndex="endIndex as number"
    />

    <!-- main section -->
    <NetWorthMainSection v-if="ready" :netWorth="netWorthSlice" :projection="projection" />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';

// Composables
import useBackend from '@/composables/backend';
import useNetWorth from '@/composables/netWorth';

// Components
import Spinner from '@/components/General/Spinner.vue';
import NetWorthUtilityBar from '@/components/NetWorth/UtilityBar.vue';
import NetWorthMainSection from '@/components/NetWorth/MainSection.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import HorizonRangeBar from '@/components/Horizon/RangeBar.vue';
import useLook from '@/composables/look';
import { projectNetWorth } from '@/services/projection';

const { activeBackend } = useBackend();

const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const {
  netWorth,
  netWorthSlice,
  dateList,
  startIndex,
  endIndex,
  setDateRange,
  loadData,
  reloadText,
  spinLoadingIcon,
} = useNetWorth();
const { isHorizon } = useLook();

// the whole plan's history, for the timeline's strip
const worths = computed(() => (netWorth.value ?? []).map(({ worth }) => worth));

// Horizon projects six months past the latest one, when the range reaches it
const projection = computed(() => {
  const all = netWorth.value ?? [];
  if (!isHorizon.value || all.length === 0 || endIndex.value !== all.length - 1) return [];
  return projectNetWorth(all);
});

const ready = computed(
  () => isBudgetSelected.value && netWorthSlice.value !== undefined && netWorthSlice.value.length > 0,
);
</script>
