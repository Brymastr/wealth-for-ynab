<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <p class="text-sm text-slate-400">
          Average cost in Canadian dollars, US trades at the
          <a
            href="https://www.bankofcanada.ca/rates/exchange/daily-exchange-rates/"
            target="_blank"
            rel="noopener"
            class="text-blue-300 underline hover:text-blue-200"
            >Bank of Canada</a
          >
          daily rate
        </p>

        <div class="flex items-center gap-1">
          <button type="button" class="bar-button" data-testid="gains-add-button" @click="emit('add')">
            Add trade
          </button>
          <button type="button" class="bar-button" data-testid="gains-import-button" @click="emit('import')">
            Import
          </button>
          <button type="button" class="bar-button" @click="download">Download</button>
          <RefreshButton id="reload-gains" :loading="loading" @click="load">
            {{ loading ? 'Loading...' : 'Refresh' }}
          </RefreshButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import RefreshButton from '@/components/General/RefreshButton.vue';
import useAcb from '@/composables/acb';
import { transactionsCsv } from '@/services/acb';
import { downloadText } from '@/services/download';

const emit = defineEmits<{ add: []; import: [] }>();
const { loading, load, transactions } = useAcb();

function download() {
  downloadText('trades.csv', transactionsCsv(transactions.value));
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.bar-button {
  @apply inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium text-slate-300 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-white;
}
</style>
