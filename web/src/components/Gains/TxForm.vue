<template>
  <Card data-testid="gains-form">
    <form class="flex flex-col gap-3 text-sm" @submit.prevent="submit">
      <p class="text-lg font-semibold text-white">{{ props.transaction ? 'Change trade' : 'Add trade' }}</p>

      <div class="flex flex-wrap gap-1" role="group" aria-label="Type">
        <button
          v-for="option of typeOptions"
          :key="option.value"
          type="button"
          class="rounded-full px-3 py-1 font-medium ring-1 transition"
          :class="
            form.type === option.value
              ? 'bg-blue-400 text-slate-950 ring-blue-400'
              : 'text-slate-400 ring-white/10 hover:bg-white/5 hover:text-white'
          "
          :aria-pressed="form.type === option.value"
          @click="form.type = option.value"
        >
          {{ option.label }}
        </button>
      </div>

      <div class="grid grid-cols-2 gap-3 md:grid-cols-4">
        <label class="field col-span-2">
          <span>Security</span>
          <input v-model="form.security" class="input" list="gains-securities" required placeholder="RIVN" />
          <datalist id="gains-securities">
            <option v-for="name of securities" :key="name" :value="name" />
          </datalist>
        </label>
        <label class="field">
          <span>Trade date</span>
          <input v-model="form.date" class="input" type="date" required />
        </label>
        <label class="field">
          <span>Currency</span>
          <select v-model="form.currency" class="input">
            <option value="CAD">CAD</option>
            <option value="USD">USD</option>
          </select>
        </label>

        <label v-if="form.type !== 'roc'" class="field">
          <span>{{ form.type === 'split' ? 'New shares per old share' : 'Shares' }}</span>
          <input v-model="form.shares" class="input" inputmode="decimal" required placeholder="0" />
        </label>
        <label v-if="form.type !== 'split'" class="field">
          <span>{{
            form.type === 'roc'
              ? 'Total returned'
              : form.origin === 'rsu' || form.origin === 'espp'
                ? 'Fair market value per share'
                : 'Price per share'
          }}</span>
          <input v-model="form.price" class="input" inputmode="decimal" required placeholder="0.00" />
        </label>
        <label v-if="form.type === 'buy' || form.type === 'sell'" class="field">
          <span>Commission</span>
          <input v-model="form.commission" class="input" inputmode="decimal" placeholder="0.00" />
        </label>
        <label v-if="form.currency === 'USD'" class="field">
          <span>CAD per US$1</span>
          <input v-model="form.fxRate" class="input" inputmode="decimal" :placeholder="ratePlaceholder" />
        </label>

        <label v-if="form.type === 'buy'" class="field">
          <span>Came from</span>
          <select v-model="form.origin" class="input">
            <option :value="null">A trade</option>
            <option value="rsu">RSU vest</option>
            <option value="espp">ESPP purchase</option>
            <option value="transfer">Transfer in</option>
          </select>
        </label>
        <label class="field col-span-2" :class="form.type === 'buy' ? 'md:col-span-3' : 'md:col-span-4'">
          <span>Memo</span>
          <input v-model="form.memo" class="input" maxlength="200" placeholder="Optional" />
        </label>
      </div>

      <p
        v-if="form.type === 'buy' && (form.origin === 'rsu' || form.origin === 'espp')"
        class="text-slate-500"
      >
        For RSUs and ESPP shares, the cost is the fair market value on the day you got them, not what you
        paid; the ESPP discount is taxed as employment income.
      </p>
      <p v-if="error" class="text-rose-300" role="alert">{{ error }}</p>

      <div class="flex flex-wrap items-center gap-2">
        <button
          type="submit"
          class="rounded-lg bg-blue-400 px-4 py-2 font-medium text-slate-950 hover:bg-blue-300"
        >
          Save
        </button>
        <button
          type="button"
          class="rounded-lg px-4 py-2 text-slate-300 hover:bg-white/5"
          @click="emit('close')"
        >
          Cancel
        </button>
        <button
          v-if="props.transaction"
          type="button"
          class="ml-auto rounded-lg px-4 py-2 text-rose-300 hover:bg-rose-400/10"
          @click="removeIt"
        >
          {{ confirmDelete ? 'Tap again to delete' : 'Delete' }}
        </button>
      </div>
    </form>
  </Card>
</template>

<script setup lang="ts">
import { computed, reactive, ref } from 'vue';
import Card from '@/components/General/Card.vue';
import useAcb, { newId } from '@/composables/acb';
import { usdCadOn, type AcbTransaction, type AcbTxType } from '@/services/acb';

const props = defineProps<{ transaction: AcbTransaction | null; security?: string | null }>();
const emit = defineEmits<{ close: [] }>();

const { securities, rates, upsert, remove } = useAcb();

const typeOptions: { value: AcbTxType; label: string }[] = [
  { value: 'buy', label: 'Buy' },
  { value: 'sell', label: 'Sell' },
  { value: 'roc', label: 'Return of capital' },
  { value: 'split', label: 'Split' },
];

const tx = props.transaction;
const form = reactive({
  type: tx?.type ?? ('buy' as AcbTxType),
  security: tx?.security ?? props.security ?? '',
  date: tx?.date ?? new Date().toISOString().slice(0, 10),
  currency: tx?.currency ?? 'CAD',
  shares: tx ? String(tx.shares) : '',
  price: tx ? String(tx.price) : '',
  commission: tx?.commission ? String(tx.commission) : '',
  fxRate: tx?.fxRate ? String(tx.fxRate) : '',
  origin: tx?.origin ?? null,
  memo: tx?.memo ?? '',
});
const error = ref('');
const confirmDelete = ref(false);

const ratePlaceholder = computed(() => {
  const rate = usdCadOn(rates.value, form.date);
  return rate ? `Bank of Canada: ${rate.toFixed(4)}` : 'Bank of Canada rate';
});

const num = (text: string) => (text.trim() === '' ? 0 : Number(text.replace(/[$,\s]/g, '')));

async function submit() {
  const shares = form.type === 'roc' ? 0 : num(form.shares);
  const price = form.type === 'split' ? 0 : num(form.price);
  const commission = num(form.commission);
  const fxRate = form.currency === 'USD' ? num(form.fxRate) : 0;
  if ([shares, price, commission, fxRate].some(value => !Number.isFinite(value) || value < 0)) {
    error.value = 'Numbers only, and none below zero.';
    return;
  }
  if (form.type !== 'roc' && shares <= 0) {
    error.value = 'Shares need to be more than zero.';
    return;
  }
  await upsert({
    id: tx?.id ?? newId(),
    security: form.security.trim(),
    date: form.date,
    type: form.type,
    shares,
    price,
    currency: form.currency,
    fxRate: fxRate || null,
    commission,
    memo: form.memo.trim() || undefined,
    source: tx?.source === 'questrade' || tx?.source === 'import' ? tx.source : 'manual',
    origin: form.type === 'buy' ? form.origin : null,
  });
  emit('close');
}

async function removeIt() {
  if (!tx) return;
  if (!confirmDelete.value) {
    confirmDelete.value = true;
    return;
  }
  await remove(tx.id);
  emit('close');
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.field {
  @apply flex flex-col gap-1 text-slate-400;
}

.input {
  @apply w-full rounded-lg bg-white/5 px-3 py-2 text-white tabular-nums ring-1 ring-white/10 outline-none focus:ring-blue-400;
}

select.input option {
  @apply bg-slate-900;
}
</style>
