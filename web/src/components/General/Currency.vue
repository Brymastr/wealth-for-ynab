<template>
  <div
    :class="[
      number < 0 ? 'text-rose-300' : arrow === false ? 'text-white' : 'text-emerald-300',
      'flex',
      'items-center',
      'whitespace-nowrap',
    ]"
  >
    <Arrow class="-mx-1" :class="{ hidden: arrow === false }" :direction="number >= 0 ? 'up' : 'down'" />
    <div>{{ value }}</div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import { formatCurrency } from '../../services/helper';
import Arrow from '@/components/Icons/ArrowUpIcon.vue';
import useCountTo from '@/composables/countTo';

const props = defineProps<{
  number: number;
  arrow?: boolean;
  full?: boolean;
  /** Jump to new values instead of counting to them, in Horizon (composables/countTo.ts). */
  instant?: boolean;
}>();

// the colour and arrow follow the real value; only the figure counts
const shown = useCountTo(
  () => props.number,
  () => props.instant === true,
);
const value = computed(() => formatCurrency(Math.abs(shown.value), props.full));
</script>
