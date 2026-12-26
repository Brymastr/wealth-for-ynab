<template>
  <Card data-testid="gains-import">
    <div class="flex flex-col gap-3 text-sm">
      <p class="text-lg font-semibold text-white">Import trades from CSV</p>
      <p class="text-slate-400">
        One trade per line with a header row: Security, Date, Type (Buy, Sell, ROC or Split), Shares, Price,
        and optionally Currency, Rate, Commission and Memo. The Download button gives a file in this shape.
      </p>
      <div class="flex flex-wrap items-center gap-2">
        <label
          class="inline-flex cursor-pointer items-center rounded-lg bg-blue-400 px-4 py-2 font-medium text-slate-950 hover:bg-blue-300"
        >
          Choose file
          <input type="file" accept=".csv,text/csv" class="sr-only" @change="pick" />
        </label>
        <button
          type="button"
          class="rounded-lg px-4 py-2 text-slate-300 hover:bg-white/5"
          @click="emit('close')"
        >
          Close
        </button>
      </div>
      <p v-if="added !== null" class="text-emerald-300" role="status">
        Added {{ added }} {{ added === 1 ? 'trade' : 'trades' }}.
      </p>
      <ul v-if="errors.length" class="list-disc pl-5 text-rose-300">
        <li v-for="message of errors.slice(0, 8)" :key="message">{{ message }}</li>
        <li v-if="errors.length > 8">and {{ errors.length - 8 }} more</li>
      </ul>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import Card from '@/components/General/Card.vue';
import useAcb from '@/composables/acb';

const emit = defineEmits<{ close: [] }>();
const { importCsv } = useAcb();

const added = ref<number | null>(null);
const errors = ref<string[]>([]);

async function pick(event: Event) {
  const input = event.target as HTMLInputElement;
  const file = input.files?.[0];
  if (!file) return;
  const result = await importCsv(await file.text());
  added.value = result.transactions.length;
  errors.value = result.errors;
  input.value = '';
}
</script>
