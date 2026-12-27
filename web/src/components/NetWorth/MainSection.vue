<template>
  <section
    class="grid grid-cols-2 sm:grid-cols-3 xl:grid-cols-6 gap-3 sm:gap-5 xl:container py-5 mx-3 xl:mx-auto"
    data-testid="net-worth-main"
  >
    <!-- graph area -->
    <CurrentNetWorthSummary
      class="col-span-full order-2 xl:col-span-2 xl:order-1"
      v-if="selectedItem"
      :selectedItem="selectedItem"
      :netWorth="props.netWorth"
      :following="hovering"
    />
    <NetWorthGraph
      class="h-screen-2/5 col-span-full order-1 xl:col-span-4 xl:order-2"
      :netWorth="props.netWorth"
      :projection="props.projection"
      v-on:dateHighlighted="dateHighlighted"
      @hovering="hovering = $event"
    />

    <!-- stats area -->
    <NetChange class="order-3" :netWorth="props.netWorth" />
    <AverageChange class="order-4" :netWorth="props.netWorth" />
    <PositiveMonths class="order-5" :netWorth="props.netWorth" />
    <NegativeMonths class="order-6" :netWorth="props.netWorth" />
    <BestMonth class="order-7" :netWorth="props.netWorth" />
    <WorstMonth class="order-8" :netWorth="props.netWorth" />
  </section>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import CurrentNetWorthSummary from '@/components/General/CurrentNetWorthSummary.vue';
import NetWorthGraph from '@/components/Graphs/NetWorth.vue';
import NetChange from '@/components/Stats/NetChange.vue';
import AverageChange from '@/components/Stats/AverageChange.vue';
import PositiveMonths from '@/components/Stats/PositiveMonths.vue';
import NegativeMonths from '@/components/Stats/NegativeMonths.vue';
import BestMonth from '@/components/Stats/BestMonth.vue';
import WorstMonth from '@/components/Stats/WorstMonth.vue';
import type { WorthDate } from '@/types';
import type { ProjectedMonth } from '@/services/projection';
const props = defineProps<{ netWorth: WorthDate[]; projection?: ProjectedMonth[] }>();

// while the pointer is on the chart the summary follows it without counting (Horizon)
const hovering = ref(false);

const selectedItem = ref(props.netWorth[props.netWorth.length - 1]);

function dateHighlighted(item: WorthDate) {
  selectedItem.value = item;
}

// New data (a refresh, a new range) replaces the months. Keep showing the month that was picked, with its new
// figures, unless it was the latest month or is gone, then show the latest one.
watch(
  () => props.netWorth,
  (netWorth, previous) => {
    const latest = netWorth[netWorth.length - 1];
    const wasLatest = selectedItem.value?.date === previous?.[previous.length - 1]?.date;
    const sameMonth = netWorth.find(({ date }) => date === selectedItem.value?.date);
    dateHighlighted(wasLatest ? latest : (sameMonth ?? latest));
  },
);
</script>
