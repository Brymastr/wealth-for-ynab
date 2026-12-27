<template>
  <Card class="flex flex-col gap-4" data-testid="retirement-scenarios">
    <div class="px-1">
      <p class="text-lg font-semibold text-white">What if</p>
      <p class="text-sm text-slate-400">
        Each scenario is your plan with some changes on top. They all run on the same simulated markets, so
        any difference comes from the change and not from luck.
      </p>
    </div>

    <!-- comparison -->
    <div class="overflow-x-auto px-1">
      <table class="w-full text-sm tabular-nums" data-testid="retirement-compare">
        <thead class="text-left text-xs text-slate-500">
          <tr>
            <th class="py-2 pr-3 font-medium">Plan</th>
            <th class="py-2 pr-3 font-medium">Money lasts</th>
            <th class="py-2 pr-3 font-medium">Earliest age</th>
            <th class="hidden py-2 font-medium sm:table-cell">At retirement</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-white/5">
          <tr>
            <td class="py-2 pr-3 font-medium text-white">Your plan</td>
            <td class="py-2 pr-3">{{ percent(props.base.success) }}</td>
            <td class="py-2 pr-3">{{ ageText(props.base.earliestAge) }}</td>
            <td class="hidden py-2 sm:table-cell">{{ money(props.base.atRetirement) }}</td>
          </tr>
          <tr v-for="(entry, i) of props.compared" :key="entry.scenario.id">
            <td class="py-2 pr-3">
              <span class="inline-flex items-center gap-2 font-medium text-white">
                <span class="h-2.5 w-2.5 rounded-full" :style="{ background: scenarioColor(i) }"></span
                >{{ entry.scenario.name || 'Scenario' }}
              </span>
            </td>
            <td class="py-2 pr-3">
              {{ percent(entry.result.success) }}
              <span
                class="block text-xs sm:inline"
                :class="tone(entry.result.success - props.base.success)"
                >{{ pointsChange(entry.result.success - props.base.success) }}</span
              >
            </td>
            <td class="py-2 pr-3">
              {{ ageText(entry.result.earliestAge) }}
              <span class="block text-xs sm:inline" :class="tone(ageGain(entry.result.earliestAge))">{{
                yearsChange(entry.result.earliestAge)
              }}</span>
            </td>
            <td class="hidden py-2 sm:table-cell">
              {{ money(entry.result.atRetirement) }}
              <span v-if="entry.result.retireAge !== props.base.retireAge" class="text-xs text-slate-500"
                >at {{ entry.result.retireAge }}</span
              >
            </td>
          </tr>
        </tbody>
      </table>
    </div>

    <div class="flex flex-col gap-3">
      <ScenarioEditor
        v-for="scenario of settings.scenarios"
        :key="scenario.id"
        :scenario="scenario"
        :color="colorOf(scenario.id)"
        :age="props.inputs.age"
        :retire-age="props.inputs.retireAge"
      />
    </div>

    <div
      v-if="settings.scenarios.length < MAX_SCENARIOS"
      class="flex flex-wrap items-center gap-2 px-1 text-sm"
    >
      <span class="text-slate-400">Add a scenario:</span>
      <button
        v-for="option of PRESETS"
        :key="option.preset"
        type="button"
        class="rounded-full px-3 py-1 font-medium text-slate-300 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-white"
        :data-testid="`scenario-add-${option.preset}`"
        @click="addScenario(option.preset)"
      >
        {{ option.label }}
      </button>
    </div>
    <p v-else class="px-1 text-sm text-slate-500">
      That's {{ MAX_SCENARIOS }} scenarios, the most there's room for.
    </p>
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';
import ScenarioEditor from './ScenarioEditor.vue';
import useRetirement from '@/composables/retirement';
import { money, percent } from '@/components/StatsPage/format';
import {
  LATEST_RETIREMENT,
  MAX_SCENARIOS,
  type PlanInputs,
  type PlanResult,
  type Scenario,
} from '@/services/retirement';
import { PRESETS } from './changeKinds';
import { scenarioColor } from './colors';

const props = defineProps<{
  base: PlanResult;
  inputs: PlanInputs;
  compared: { scenario: Scenario; result: PlanResult }[];
}>();
const { settings, addScenario } = useRetirement();

/** Colours follow the shown scenarios, so the table, the chart and the editor match; hidden ones are grey. */
function colorOf(id: string) {
  const shown = props.compared.findIndex(({ scenario }) => scenario.id === id);
  return shown === -1 ? 'rgba(148, 163, 184, 0.45)' : scenarioColor(shown);
}

const ageText = (age: number | null) => (age === null ? `Past ${LATEST_RETIREMENT}` : String(age));

/** Years sooner (positive) the scenario's earliest age is than the plan's. */
function ageGain(age: number | null) {
  const base = props.base.earliestAge ?? LATEST_RETIREMENT + 1;
  return base - (age ?? LATEST_RETIREMENT + 1);
}

function yearsChange(age: number | null) {
  const gain = ageGain(age);
  if (gain === 0) return 'same';
  const years = Math.abs(gain) === 1 ? 'year' : 'years';
  return gain > 0 ? `${gain} ${years} sooner` : `${-gain} ${years} later`;
}

function pointsChange(difference: number) {
  const points = Math.round(difference * 100);
  return points === 0 ? 'same' : `${points > 0 ? '+' : ''}${points} pts`;
}

const tone = (value: number) =>
  value > 0 ? 'text-emerald-300' : value < 0 ? 'text-rose-300' : 'text-slate-500';
</script>
