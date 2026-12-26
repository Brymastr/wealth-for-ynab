<template>
  <section class="grid grid-cols-2 gap-3 lg:grid-cols-4" data-testid="gains-summary">
    <Card v-for="stat of stats" :key="stat.label">
      <p class="text-xs font-medium tracking-wide text-slate-400 uppercase">{{ stat.label }}</p>
      <p class="mt-1 text-xl font-semibold text-white tabular-nums sm:text-2xl" :class="stat.tone">
        {{ stat.value }}
      </p>
      <p class="mt-0.5 text-xs text-slate-500">{{ stat.note }}</p>
    </Card>
  </section>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import useAcb from '@/composables/acb';
import { formatCurrency } from '@/services/helper';

const { list, years } = useAcb();

const thisYear = new Date().getFullYear();
const stats = computed(() => {
  const year = years.value.find(entry => entry.year === thisYear);
  const held = list.value.filter(holding => holding.shares > 0);
  const gain = year?.gain ?? 0;
  return [
    {
      label: 'Cost base held',
      value: formatCurrency(
        held.reduce((sum, holding) => sum + holding.acb, 0),
        true,
      ),
      note: `${held.length} ${held.length === 1 ? 'security' : 'securities'}`,
      tone: '',
    },
    {
      label: `${thisYear} capital gains`,
      value: formatCurrency(gain, true),
      note: `${year?.sales.length ?? 0} sales`,
      tone: gain < 0 ? 'text-rose-300' : '',
    },
    {
      label: `${thisYear} taxable`,
      value: formatCurrency(year?.taxable ?? 0, true),
      note: 'Half of a net gain',
      tone: '',
    },
    {
      label: 'Denied losses',
      value: formatCurrency(year?.deniedLoss ?? 0, true),
      note: 'Superficial loss, added to ACB',
      tone: (year?.deniedLoss ?? 0) > 0 ? 'text-amber-200' : '',
    },
  ];
});
</script>
