<template>
  <Card class="mx-auto max-w-lg" data-testid="retirement-start">
    <p class="px-1 text-lg font-semibold text-white">Plan your retirement</p>
    <p class="px-1 pb-4 text-sm text-slate-400">
      I'll start from what your investment accounts hold and what you've saved and spent over the last year in
      YNAB. Two things YNAB doesn't know come first.
    </p>
    <form class="grid grid-cols-2 gap-3 px-1 text-sm" @submit.prevent="start">
      <label class="flex flex-col gap-1 text-slate-400">
        <span>Year you were born</span>
        <NumberInput v-model="birthYear" label="Year you were born" placeholder="1990" nullable />
      </label>
      <label class="flex flex-col gap-1 text-slate-400">
        <span>Age you'd like to retire</span>
        <NumberInput v-model="retireAge" label="Age you'd like to retire" :min="30" :max="80" />
      </label>
      <p v-if="error" class="col-span-2 text-rose-300">{{ error }}</p>
      <button
        type="submit"
        class="col-span-2 mt-1 rounded-lg bg-blue-400 px-3 py-2 font-medium text-slate-950 transition hover:bg-blue-300"
        data-testid="retirement-start-button"
      >
        See my plan
      </button>
    </form>
  </Card>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Card from '@/components/General/Card.vue';
import NumberInput from './NumberInput.vue';
import useRetirement from '@/composables/retirement';

const { settings, save } = useRetirement();
const birthYear = ref<number | null>(settings.value.birthYear);
const retireAge = ref<number | null>(settings.value.retireAge);
const error = ref('');

function start() {
  const thisYear = new Date().getFullYear();
  const year = birthYear.value;
  if (year === null || year < thisYear - 100 || year > thisYear - 16) {
    error.value = 'Enter the four-digit year you were born.';
    return;
  }
  error.value = '';
  save({ birthYear: year, retireAge: retireAge.value ?? 60 });
}
</script>
