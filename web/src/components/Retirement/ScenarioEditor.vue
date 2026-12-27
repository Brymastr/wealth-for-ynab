<template>
  <div
    class="rounded-xl bg-white/[0.02] p-3 ring-1 ring-white/10"
    :data-testid="`scenario-${props.scenario.id}`"
  >
    <div class="flex items-center gap-2">
      <span
        class="h-3 w-3 shrink-0 rounded-full"
        :style="{ background: props.color }"
        aria-hidden="true"
      ></span>
      <input
        class="min-w-0 flex-1 rounded-lg bg-transparent px-2 py-1 font-medium text-white ring-1 ring-transparent outline-none hover:ring-white/10 focus:ring-blue-400"
        :value="props.scenario.name"
        maxlength="60"
        aria-label="Scenario name"
        @change="update({ name: ($event.target as HTMLInputElement).value })"
      />
      <button
        type="button"
        class="rounded-full px-2.5 py-1 text-xs font-medium ring-1 transition"
        :class="
          props.scenario.on
            ? 'bg-white/10 text-white ring-white/20'
            : 'text-slate-400 ring-white/10 hover:text-white'
        "
        :aria-pressed="props.scenario.on"
        @click="update({ on: !props.scenario.on })"
      >
        {{ props.scenario.on ? 'Shown' : 'Hidden' }}
      </button>
      <button
        type="button"
        class="rounded-lg p-1.5 text-slate-500 transition hover:bg-white/5 hover:text-rose-300"
        aria-label="Remove scenario"
        @click="removeScenario(props.scenario.id)"
      >
        <CloseIcon aria-hidden="true" />
      </button>
    </div>

    <ul class="mt-3 flex flex-col gap-2 text-sm">
      <li
        v-for="(change, i) of props.scenario.changes"
        :key="i"
        class="grid grid-cols-2 items-end gap-2 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)_minmax(0,0.6fr)_minmax(0,0.6fr)_auto]"
      >
        <label class="field col-span-2 sm:col-span-1">
          <span>Change</span>
          <select
            class="input"
            :value="change.kind"
            @change="setKind(i, ($event.target as HTMLSelectElement).value as ChangeKind)"
          >
            <option v-for="info of CHANGE_KINDS" :key="info.kind" :value="info.kind">{{ info.label }}</option>
          </select>
        </label>
        <label class="field">
          <span>{{ kindInfo(change.kind).amount }}</span>
          <NumberInput
            :model-value="change.amount"
            :label="kindInfo(change.kind).amount"
            :decimals="kindInfo(change.kind).decimals"
            @update:model-value="setChange(i, { amount: $event ?? 0 })"
          />
        </label>
        <label v-if="kindInfo(change.kind).from" class="field">
          <span>{{ kindInfo(change.kind).until ? 'From age' : 'At age' }}</span>
          <NumberInput
            :model-value="change.fromAge"
            label="From age"
            :min="props.age"
            :max="110"
            @update:model-value="setChange(i, { fromAge: $event ?? props.age })"
          />
        </label>
        <span v-else class="hidden sm:block"></span>
        <label v-if="kindInfo(change.kind).until" class="field">
          <span>To age</span>
          <NumberInput
            :model-value="change.toAge"
            label="To age"
            :placeholder="change.kind === 'saving' ? 'Retiring' : 'For good'"
            :min="props.age"
            :max="110"
            nullable
            @update:model-value="setChange(i, { toAge: $event })"
          />
        </label>
        <span v-else class="hidden sm:block"></span>
        <button
          type="button"
          class="justify-self-end rounded-lg p-2 text-slate-500 transition hover:bg-white/5 hover:text-rose-300 sm:col-span-1"
          :class="kindInfo(change.kind).until ? '' : 'col-span-2'"
          aria-label="Remove change"
          @click="removeChange(i)"
        >
          <CloseIcon aria-hidden="true" />
        </button>
      </li>
    </ul>

    <button
      v-if="props.scenario.changes.length < MAX_CHANGES"
      type="button"
      class="mt-3 text-sm font-medium text-blue-300 hover:text-blue-200"
      @click="addChange"
    >
      Add a change
    </button>
  </div>
</template>

<script setup lang="ts">
import CloseIcon from '~icons/ri/close-line';
import NumberInput from './NumberInput.vue';
import useRetirement from '@/composables/retirement';
import { MAX_CHANGES, type ChangeKind, type PlanChange, type Scenario } from '@/services/retirement';
import { CHANGE_KINDS, kindInfo } from './changeKinds';

const props = defineProps<{ scenario: Scenario; color: string; age: number; retireAge: number }>();
const { updateScenario, removeScenario } = useRetirement();

const update = (changes: Partial<Scenario>) => updateScenario(props.scenario.id, changes);

function setChange(index: number, changes: Partial<PlanChange>) {
  update({
    changes: props.scenario.changes.map((change, i) => (i === index ? { ...change, ...changes } : change)),
  });
}

/** A new kind starts from an amount that suits it. */
function setKind(index: number, kind: ChangeKind) {
  const amount =
    kind === 'retireAge'
      ? props.retireAge
      : kind === 'returnRate'
        ? 4
        : kind === 'cost' || kind === 'windfall'
          ? 25000
          : 500;
  setChange(index, { kind, amount, toAge: null });
}

function removeChange(index: number) {
  update({ changes: props.scenario.changes.filter((_, i) => i !== index) });
}

function addChange() {
  update({
    changes: [...props.scenario.changes, { kind: 'spending', amount: 500, fromAge: props.age, toAge: null }],
  });
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.field {
  @apply flex min-w-0 flex-col gap-1 text-xs text-slate-400;
}

.input {
  @apply w-full rounded-lg bg-white/5 px-3 py-2 text-sm text-white ring-1 ring-white/10 outline-none focus:ring-blue-400;
}

select.input option {
  @apply bg-slate-900;
}
</style>
