<template>
  <Card class="flex flex-col gap-4" :data-testid="`room-card-${props.type}`">
    <!-- header -->
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="text-lg font-semibold text-white">{{ roomTypeLabel[props.type] }}</p>
        <p class="truncate text-sm text-slate-500">
          {{ accounts.length > 0 ? accounts.map(({ name }) => name).join(', ') : 'No account picked yet' }}
        </p>
      </div>
      <button
        v-if="summary && !editing"
        type="button"
        class="shrink-0 rounded-lg px-3 py-1 text-sm font-medium text-slate-400 ring-1 ring-white/10 hover:bg-white/5 hover:text-white"
        @click="editing = true"
      >
        Edit figures
      </button>
    </div>

    <!-- figures to start from -->
    <template v-if="!summary || editing">
      <p v-if="!summary" class="text-slate-300">{{ prompt }}</p>
      <StartForm :type="props.type" :canCancel="!!summary" @done="editing = false" />
    </template>

    <!-- the room -->
    <template v-else-if="current">
      <div>
        <p class="text-sm font-medium text-slate-400">Room left in {{ current.year }}</p>
        <p
          class="py-1 text-4xl font-semibold tracking-tight tabular-nums"
          :class="current.remaining < 0 ? 'text-rose-300' : 'text-white'"
          data-testid="room-left"
        >
          {{ money(current.remaining) }}
        </p>
        <div
          class="mt-2 h-2 overflow-hidden rounded-full bg-white/10"
          role="progressbar"
          :aria-valuenow="Math.round(usedShare * 100)"
          aria-valuemin="0"
          aria-valuemax="100"
          :aria-label="`${roomTypeLabel[props.type]} room used`"
        >
          <div
            class="h-full rounded-full"
            :class="current.remaining < 0 ? 'bg-rose-400' : 'bg-blue-400'"
            :style="{ width: `${usedShare * 100}%` }"
          ></div>
        </div>
        <p class="pt-2 text-sm text-slate-400">
          Contributed {{ money(current.contributions) }} of {{ money(current.available) }}
        </p>
      </div>

      <ul class="flex flex-col gap-1 text-sm text-slate-400">
        <li v-if="props.type === 'rrsp'">
          Contributions until {{ deadline }} count toward {{ current.year }}.
        </li>
        <li v-if="props.type === 'tfsa' && current.withdrawals > 0">
          You withdrew {{ money(current.withdrawals) }}, which comes back as room on January 1,
          {{ current.year + 1 }}.
        </li>
        <li v-if="props.type === 'fhsa' && summary.lifetimeLeft !== undefined">
          {{ money(summary.lifetimeLeft) }} of the $40,000 lifetime limit is left.
        </li>
        <li v-if="next" data-testid="room-next">
          About {{ money(next.available) }} on January 1, {{ next.year }}{{ nextNote }}
        </li>
      </ul>

      <p
        v-if="summary.warning"
        class="rounded-lg bg-rose-400/10 px-3 py-2 text-sm text-rose-200 ring-1 ring-rose-400/30"
      >
        {{ summary.warning }}
      </p>
    </template>
  </Card>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import { addDays, format } from 'date-fns';
import Card from '@/components/General/Card.vue';
import StartForm from '@/components/Room/StartForm.vue';
import useRoom from '@/composables/room';
import { RRSP_FIRST_DAYS } from '@/services/limits';
import { roomTypeLabel } from '@/services/room';
import { formatCurrency } from '@/services/helper';
import type { RoomType } from '@/types';

const props = defineProps<{ type: RoomType }>();

const { summaries, accountsByType } = useRoom();

const editing = ref(false);

const summary = computed(() => summaries.value[props.type]);
const current = computed(() => summary.value?.current ?? null);
const next = computed(() => summary.value?.next ?? null);
const accounts = computed(() => accountsByType.value[props.type]);

const money = (value: number) => formatCurrency(value, true);

const usedShare = computed(() => {
  const year = current.value;
  if (!year || year.available <= 0) return year && year.contributions > 0 ? 1 : 0;
  return Math.min(1, Math.max(0, year.contributions / year.available));
});

const deadline = computed(() => {
  const year = current.value?.year ?? new Date().getFullYear();
  return format(addDays(new Date(year + 1, 0, 1), RRSP_FIRST_DAYS - 1), 'MMMM d, yyyy');
});

const nextNote = computed(() => {
  const year = next.value;
  if (!year) return '.';
  if (year.missingIncome) return `, before new room. Add your ${year.year - 1} earned income to include it.`;
  if (!year.limitPublished) return `, using the last published limit until CRA publishes ${year.year}'s.`;
  return '.';
});

const prompt = computed(() => {
  if (props.type === 'tfsa')
    return 'Add your TFSA room on January 1, and I’ll take off what you’ve put in since.';
  if (props.type === 'rrsp') return 'Add the RRSP deduction limit from your notice of assessment.';
  return 'Add your FHSA participation room, or the year you opened your FHSA.';
});
</script>
