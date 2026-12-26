<template>
  <Card data-testid="gains-questrade">
    <div class="flex flex-col gap-3 text-sm">
      <div class="flex flex-wrap items-center justify-between gap-2">
        <p class="text-lg font-semibold text-white">Questrade</p>
        <button
          v-if="status?.connected"
          type="button"
          class="rounded-lg px-3 py-1.5 text-slate-400 hover:bg-white/5 hover:text-white"
          @click="disconnect"
        >
          Disconnect
        </button>
      </div>

      <p v-if="isSample" class="text-slate-400">
        Questrade sync works when you're signed in with YNAB, not in mock mode.
      </p>
      <p v-else-if="status === null" class="text-slate-400">
        {{ error || 'Checking your Questrade connection...' }}
      </p>

      <!-- connect -->
      <form v-else-if="!status.connected" class="flex flex-col gap-3" @submit.prevent="connect">
        <p class="text-slate-400">
          Bring in buys and sales from your taxable Questrade accounts. In Questrade, open App Hub, register a
          personal app with account access, make a new device token, and paste it here. It's read-only, it's
          stored encrypted, and Questrade replaces it each time it's used.
          <a
            href="https://www.questrade.com/api/documentation/getting-started"
            target="_blank"
            rel="noopener"
            class="text-blue-300 underline hover:text-blue-200"
            >Questrade's steps</a
          >
        </p>
        <div class="flex flex-wrap gap-2">
          <input
            v-model="token"
            class="input min-w-0 flex-1"
            autocomplete="off"
            spellcheck="false"
            placeholder="Refresh token"
            aria-label="Questrade refresh token"
          />
          <button type="submit" class="primary" :disabled="busy">
            {{ busy ? 'Connecting...' : 'Connect' }}
          </button>
        </div>
      </form>

      <!-- sync -->
      <template v-else>
        <div class="flex flex-wrap gap-2" role="group" aria-label="Accounts to sync">
          <label
            v-for="account of status.accounts"
            :key="account.number"
            class="flex items-center gap-2 rounded-lg px-3 py-1.5 ring-1 ring-white/10"
            :class="{ 'opacity-60': !account.taxable }"
            :title="account.taxable ? '' : 'Registered accounts have no capital gains'"
          >
            <input v-model="picked" type="checkbox" :value="account.number" class="accent-blue-400" />
            {{ account.type }} ····{{ account.number.slice(-4) }}
          </label>
        </div>
        <div class="flex flex-wrap items-end gap-2">
          <label class="field">
            <span>From</span>
            <input v-model="from" type="date" class="input" />
          </label>
          <button type="button" class="primary" :disabled="busy || picked.length === 0" @click="sync">
            {{ busy ? progress : 'Check for trades' }}
          </button>
        </div>

        <div v-if="preview" class="flex flex-col gap-3 rounded-xl bg-white/[0.03] p-3 ring-1 ring-white/10">
          <p class="text-white">
            {{ preview.added.length }} new {{ preview.added.length === 1 ? 'trade' : 'trades' }}
            <span class="text-slate-400">· {{ preview.known }} already here</span>
          </p>

          <div v-if="newSymbols.length && securities.length" class="flex flex-col gap-2">
            <p class="text-slate-400">Join a symbol to a security you already track, or keep it separate.</p>
            <label v-for="symbol of newSymbols" :key="symbol" class="flex flex-wrap items-center gap-2">
              <span class="w-20 text-white">{{ symbol }}</span>
              <select v-model="picks[symbol]" class="input w-auto" :aria-label="`Security for ${symbol}`">
                <option :value="symbol">Keep as {{ symbol }}</option>
                <option v-for="name of securities" :key="name" :value="name">{{ name }}</option>
              </select>
            </label>
          </div>

          <div v-if="checks.length" class="flex flex-col gap-1">
            <p class="text-slate-400">
              Shares moved in from another broker arrive with no cost, so they aren't added. Your RSU, ESPP
              and transfer buys should add up to them:
            </p>
            <p v-for="check of checks" :key="check.symbol" :class="gapTone(check)">
              {{ check.security }}: {{ shares(check.movedIn) }} moved in,
              {{ shares(check.entered) }} entered{{
                check.entered >= check.movedIn ? '' : `, ${shares(check.movedIn - check.entered)} to add`
              }}
            </p>
          </div>
          <p v-if="preview.other.length" class="text-slate-400">
            {{ preview.other.length }} other share changes (journals or corporate actions) weren't added;
            check them against your statements.
          </p>

          <div class="flex flex-wrap gap-2">
            <button type="button" class="primary" :disabled="preview.added.length === 0" @click="apply">
              Add {{ preview.added.length }} {{ preview.added.length === 1 ? 'trade' : 'trades' }}
            </button>
            <button
              type="button"
              class="rounded-lg px-4 py-2 text-slate-300 hover:bg-white/5"
              @click="preview = null"
            >
              Cancel
            </button>
          </div>
        </div>
        <p v-if="done" class="text-emerald-300" role="status">{{ done }}</p>
      </template>

      <p v-if="error && status !== null" class="text-rose-300" role="alert">{{ error }}</p>
    </div>
  </Card>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import Card from '@/components/General/Card.vue';
import useAcb from '@/composables/acb';
import { apiMessage, type QuestradeStatus } from '@/api/AcbApi';
import { addDays } from '@/services/acb';
import {
  fromQuestrade,
  transferCheck,
  type QuestradeActivity,
  type QuestradeImport,
} from '@/services/questrade';

const { transactions, names, securities, isSample, addMany, api } = useAcb();

const status = ref<QuestradeStatus | null>(null);
const token = ref('');
const busy = ref(false);
const progress = ref('');
const error = ref('');
const done = ref('');
const picked = ref<string[]>([]);
const preview = ref<QuestradeImport | null>(null);
const transfers = ref<QuestradeImport['transfersIn']>([]);
const picks = reactive<Record<string, string>>({});

const lastQuestradeTrade = computed(() =>
  transactions.value
    .filter(tx => tx.source === 'questrade')
    .map(tx => tx.date)
    .sort()
    .at(-1),
);
const from = ref(lastQuestradeTrade.value ? addDays(lastQuestradeTrade.value, -14) : '2017-01-01');

const newSymbols = computed(() =>
  [...new Set((preview.value?.added ?? []).map(tx => tx.security))].filter(
    symbol => !names.value[symbol] && !securities.value.includes(symbol),
  ),
);
const checks = computed(() =>
  transferCheck(transfers.value, transactions.value, { ...names.value, ...picks }),
);

const shareFormat = new Intl.NumberFormat('en-CA', { maximumFractionDigits: 4 });
const shares = (value: number) => shareFormat.format(value);
const gapTone = (check: { movedIn: number; entered: number }) =>
  check.entered >= check.movedIn ? 'text-slate-300' : 'text-amber-200';

function setStatus(next: QuestradeStatus) {
  status.value = next;
  picked.value = next.accounts.filter(account => account.taxable).map(account => account.number);
}

onMounted(async () => {
  if (isSample.value) return;
  try {
    setStatus(await api().questradeStatus());
  } catch (e) {
    error.value = apiMessage(e) ?? "Couldn't check your Questrade connection.";
  }
});

async function connect() {
  busy.value = true;
  error.value = '';
  try {
    setStatus(await api().connectQuestrade(token.value.trim()));
    token.value = '';
  } catch (e) {
    error.value = apiMessage(e) ?? "Couldn't connect to Questrade.";
  } finally {
    busy.value = false;
  }
}

async function disconnect() {
  error.value = '';
  try {
    setStatus(await api().disconnectQuestrade());
    preview.value = null;
  } catch (e) {
    error.value = apiMessage(e) ?? "Couldn't disconnect Questrade.";
  }
}

async function sync() {
  busy.value = true;
  error.value = '';
  done.value = '';
  preview.value = null;
  const today = new Date().toISOString().slice(0, 10);
  const found: QuestradeActivity[] = [];
  try {
    // one account and about six months at a time, one after another, because each call may renew the token
    for (const account of picked.value) {
      let start = from.value;
      while (start <= today) {
        const end = [addDays(start, 180), today].sort()[0];
        progress.value = `Reading ····${account.slice(-4)} from ${start}...`;
        found.push(...(await api().questradeActivities(account, start, end)));
        start = addDays(end, 1);
      }
    }
    const result = fromQuestrade(found, transactions.value, names.value);
    for (const symbol of new Set(result.added.map(tx => tx.security))) picks[symbol] ??= symbol;
    transfers.value = result.transfersIn;
    preview.value = result;
  } catch (e) {
    error.value = apiMessage(e) ?? "Couldn't read your Questrade activity.";
    if ((e as { response?: { status?: number } }).response?.status === 409)
      status.value = { connected: false, accounts: [] };
  } finally {
    busy.value = false;
    progress.value = '';
  }
}

async function apply() {
  if (!preview.value) return;
  const chosen: Record<string, string> = {};
  for (const symbol of newSymbols.value)
    if (picks[symbol] && picks[symbol] !== symbol) chosen[symbol] = picks[symbol];
  const added = preview.value.added.map(tx => ({ ...tx, security: chosen[tx.security] ?? tx.security }));
  await addMany(added, chosen);
  done.value = `Added ${added.length} ${added.length === 1 ? 'trade' : 'trades'} from Questrade.`;
  preview.value = null;
}
</script>

<style scoped>
@reference '../../assets/styles/index.css';

.field {
  @apply flex flex-col gap-1 text-slate-400;
}

.input {
  @apply rounded-lg bg-white/5 px-3 py-2 text-white tabular-nums ring-1 ring-white/10 outline-none focus:ring-blue-400;
}

select.input option {
  @apply bg-slate-900;
}

.primary {
  @apply rounded-lg bg-blue-400 px-4 py-2 font-medium text-slate-950 hover:bg-blue-300 disabled:cursor-not-allowed disabled:opacity-50;
}
</style>
