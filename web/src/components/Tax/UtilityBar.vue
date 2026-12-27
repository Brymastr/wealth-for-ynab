<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <div class="flex flex-wrap items-center gap-2 text-sm" role="group" aria-label="Tax year">
          <span class="text-slate-400">Tax year</span>
          <button
            v-for="option of years"
            :key="option"
            type="button"
            class="rounded-full px-3 py-1 font-medium ring-1 transition"
            :class="
              year === option
                ? 'bg-blue-400 text-slate-950 ring-blue-400'
                : 'text-slate-300 ring-white/15 hover:bg-white/5 hover:text-white'
            "
            :aria-pressed="year === option"
            :data-testid="`tax-year-${option}`"
            @click="setYear(option)"
          >
            {{ option }}
          </button>
        </div>

        <p class="text-sm text-slate-400">
          Rates from
          <a
            :href="ESTIMATE_SOURCES.payroll"
            target="_blank"
            rel="noopener"
            class="text-blue-300 underline hover:text-blue-200"
            >CRA</a
          >, updated {{ sourceDate }}
        </p>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { format } from 'date-fns';
import useTax from '@/composables/tax';
import { ESTIMATE_SOURCES, ESTIMATE_SOURCE_DATE } from '@/services/taxEstimate';

const { years, year, setYear } = useTax();

const sourceDate = format(new Date(`${ESTIMATE_SOURCE_DATE}T12:00:00`), 'MMM d, yyyy');
</script>
