<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="xl:container mx-auto flex h-header items-center justify-between gap-3 px-3 xl:px-0">
      <DateRangeComponent
        :dateList="props.dateList"
        :startIndex="startIndex"
        :endIndex="endIndex"
        :open="sliderVisible"
        @click="toggleSlider()"
      />
      <RefreshButton id="reload-net-worth" :loading="spinLoadingIcon" @click="loadData">
        {{ spinLoadingIcon ? 'Loading...' : reloadText }}
      </RefreshButton>
    </div>

    <div class="border-t border-white/10 bg-slate-900/60" v-show="sliderVisible">
      <div class="xl:container mx-auto px-3 py-4 xl:px-0">
        <DateSlider
          :dates="props.dateList"
          :selectedStartIndex="startIndex"
          :selectedEndIndex="endIndex"
          @dateSelected="dateSelected"
          :visible="sliderVisible"
        />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import type { DateRangeIndices } from '@/types';
import useNetWorth from '@/composables/netWorth';
import DateRangeComponent from '@/components/General/DateRange.vue';
import DateSlider from '@/components/General/DateSlider/DateSlider.vue';
import RefreshButton from '@/components/General/RefreshButton.vue';

const props = defineProps<{
  dateList: string[];
  startIndex: number;
  endIndex: number;
}>();

const { loadData, reloadText, spinLoadingIcon, setDateRange } = useNetWorth();

const sliderVisible = ref(false);
function toggleSlider() {
  sliderVisible.value = !sliderVisible.value;
}

const dateSelected = (dateRange: DateRangeIndices) => setDateRange(dateRange);
</script>
