<template>
  <div class="grid grid-cols-1 gap-5 lg:col-span-3 lg:grid-cols-3">
    <Kpi
      label="Chance your money lasts"
      :value="percent(props.base.success)"
      :detail="lastsDetail"
      data-testid="retirement-success"
    />
    <Kpi
      label="Earliest age that works"
      :value="props.base.earliestAge === null ? `Past ${LATEST_RETIREMENT}` : String(props.base.earliestAge)"
      detail="Nine times in ten, saving what you save now"
      data-testid="retirement-earliest"
    />
    <Kpi
      label="At retirement, in the middle path"
      :value="money(props.base.atRetirement)"
      :detail="`The 4% rule's number is ${money(props.base.fireNumber)}`"
      data-testid="retirement-at-retirement"
    />
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Kpi from '@/components/Income/Kpi.vue';
import { money, percent } from '@/components/StatsPage/format';
import { LATEST_RETIREMENT, type PlanInputs, type PlanResult } from '@/services/retirement';

const props = defineProps<{ base: PlanResult; inputs: PlanInputs }>();

const lastsDetail = computed(() => {
  const { runsOutAge, success } = props.base;
  const to = `Retiring at ${props.base.retireAge}, to age ${props.inputs.planToAge}`;
  if (success < 1 && runsOutAge !== null)
    return `${to}. When it runs short, it's around ${Math.round(runsOutAge)}.`;
  return to;
});
</script>
