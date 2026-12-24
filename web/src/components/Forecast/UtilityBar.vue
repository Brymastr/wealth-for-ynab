<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="xl:container mx-auto flex h-header items-center justify-between gap-3 px-3 xl:px-0">
      <DateRangeComponent
        :dateList="dateList"
        :startIndex="startIndex"
        :endIndex="endIndex"
        :open="sliderVisible"
        @click="toggleSlider()"
      />
      <RefreshButton id="reload-forecast" :loading="spinLoadingIcon" @click="loadData">
        {{ spinLoadingIcon ? 'Loading...' : reloadText }}
      </RefreshButton>
    </div>

    <div class="border-t border-white/10 bg-slate-900/60" v-show="sliderVisible">
      <div class="xl:container mx-auto px-3 py-4 xl:px-0">
        <DateSlider
          :dates="dateList"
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
import DateRangeComponent from '@/components/General/DateRange.vue';
import DateSlider from '@/components/General/DateSlider/DateSlider.vue';
import RefreshButton from '@/components/General/RefreshButton.vue';
import useForecast from '@/composables/forecast';

defineProps<{
  dateList: string[];
  startIndex: number;
  endIndex: number;
}>();

const emit = defineEmits(['dateSelected']);

const { loadData, reloadText, spinLoadingIcon } = useForecast();

const sliderVisible = ref(false);
function toggleSlider() {
  sliderVisible.value = !sliderVisible.value;
}

const dateSelected = (dateRange: DateRangeIndices) => emit('dateSelected', dateRange);
</script>
