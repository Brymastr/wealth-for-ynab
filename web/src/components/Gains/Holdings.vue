<template>
  <Card class="overflow-x-auto" data-testid="gains-holdings">
    <div class="flex items-center justify-between px-1 pb-3">
      <p class="text-lg font-semibold text-white">Holdings</p>
      <label class="flex items-center gap-2 text-sm text-slate-400">
        <input v-model="showClosed" type="checkbox" class="accent-blue-400" />
        Show sold out
      </label>
    </div>
    <table class="w-full text-left text-sm whitespace-nowrap tabular-nums sm:text-base">
      <thead>
        <tr class="border-b border-white/10 text-xs tracking-wide text-slate-400 uppercase">
          <th class="font-medium px-1.5 py-2 sm:px-2">Security</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Shares</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">ACB</th>
          <th class="font-medium px-1.5 py-2 sm:px-2 text-right">Per share</th>
          <th class="hidden font-medium px-2 py-2 text-right sm:table-cell">Realized</th>
        </tr>
      </thead>
      <tbody>
        <tr
          v-for="(holding, index) of shown"
          :key="holding.security"
          class="cursor-pointer transition hover:bg-white/5"
          :class="{
            'bg-white/[0.03]': index % 2 === 1 && holding.security !== selected,
            'bg-blue-400/10': holding.security === selected,
          }"
          :data-testid="`gains-holding-${index}`"
          @click="emit('select', holding.security)"
        >
          <td class="px-1.5 py-2 sm:px-2">
            <span class="text-white" :class="{ 'text-blue-200': holding.security === selected }">{{
              holding.security
            }}</span>
            <span
              v-if="holding.problems"
              class="ml-2 rounded-full bg-amber-400/15 px-2 py-0.5 text-xs text-amber-200"
              :title="`${holding.problems} rows need a look`"
              >{{ holding.problems }} to check</span
            >
          </td>
          <td class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell">{{ shares(holding.shares) }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right">{{ formatCurrency(holding.acb, true) }}</td>
          <td class="px-1.5 py-2 sm:px-2 text-right">
            {{ holding.shares ? perShare(holding.acbPerShare) : '–' }}
          </td>
          <td
            class="hidden px-1.5 py-2 sm:px-2 text-right sm:table-cell"
            :class="holding.realizedGain < 0 ? 'text-rose-300' : ''"
          >
            {{ formatCurrency(holding.realizedGain, true) }}
          </td>
        </tr>
        <tr v-if="shown.length === 0">
          <td colspan="5" class="px-2 py-6 text-center text-slate-500">No holdings yet.</td>
        </tr>
      </tbody>
    </table>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import Card from '@/components/General/Card.vue';
import useAcb from '@/composables/acb';
import { formatCurrency, formatCurrencyCents } from '@/services/helper';

defineProps<{ selected: string | null }>();
const emit = defineEmits<{ select: [security: string] }>();

const { list } = useAcb();
const showClosed = ref(false);
const shown = computed(() => list.value.filter(holding => showClosed.value || holding.shares > 0));

const shareFormat = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 4 });
const shares = (value: number) => shareFormat.format(value);
const perShare = (value: number) => formatCurrencyCents(value);
</script>
