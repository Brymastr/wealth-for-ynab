<template>
  <div>
    <!-- header fix -->
    <HeaderFix />

    <Spinner v-if="!loaded">Loading your trades...</Spinner>

    <template v-else>
      <GainsUtilityBar @add="openForm(null)" @import="importing = !importing" />

      <section class="flex flex-col gap-5 xl:container py-5 mx-3 xl:mx-auto">
        <p
          v-if="loadFailed || saveFailed"
          class="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
          data-testid="gains-save-failed"
        >
          {{
            loadFailed
              ? "Couldn't load your trades from your account, so this shows the copy saved in this browser."
              : "Your last change is saved in this browser, but I couldn't save it to your account. It'll try again the next time you change something."
          }}
        </p>
        <p
          v-if="ratesFailed"
          class="rounded-lg bg-amber-400/10 px-3 py-2 text-sm text-amber-200 ring-1 ring-amber-400/30"
        >
          Couldn't load Bank of Canada exchange rates. US trades without a rate of their own are marked to
          check.
        </p>

        <TxForm
          v-if="formOpen"
          :key="formKey"
          :transaction="editing"
          :security="formSecurity"
          @close="formOpen = false"
        />
        <ImportBox v-if="importing" @close="importing = false" />

        <template v-if="transactions.length > 0">
          <GainsSummary />
          <Holdings :selected="selectedSecurity" @select="select" />
          <Ledger v-if="selectedHolding" :holding="selectedHolding" @edit="openForm" @add="addFor" />
          <Years />
        </template>
        <Card v-else class="text-slate-400">
          <p class="text-lg font-semibold text-white">Track your adjusted cost base</p>
          <p class="mt-2">
            Add your buys and sales, or import them from a CSV file, and this works out ACB per share, capital
            gains by year and superficial losses. Shares from RSUs and ESPP purchases go in as buys at their
            fair market value.
          </p>
        </Card>

        <Questrade v-if="features.questrade" />

        <p v-if="isSample" class="text-sm text-slate-500">
          Mock mode: these trades are made up, and changes stay in this browser.
          <button type="button" class="text-blue-300 underline hover:text-blue-200" @click="resetSample">
            Reset the sample
          </button>
        </p>
      </section>
    </template>
  </div>
</template>

<script setup lang="ts">
import { features } from '@/features';
import { computed, ref, watch } from 'vue';
import useAcb from '@/composables/acb';
import useBackend from '@/composables/backend';
import type { AcbTransaction } from '@/services/acb';

import Card from '@/components/General/Card.vue';
import Spinner from '@/components/General/Spinner.vue';
import HeaderFix from '@/components/General/HeaderFix.vue';
import GainsUtilityBar from '@/components/Gains/UtilityBar.vue';
import GainsSummary from '@/components/Gains/Summary.vue';
import Holdings from '@/components/Gains/Holdings.vue';
import Ledger from '@/components/Gains/Ledger.vue';
import Years from '@/components/Gains/Years.vue';
import TxForm from '@/components/Gains/TxForm.vue';
import ImportBox from '@/components/Gains/ImportBox.vue';
import Questrade from '@/components/Gains/Questrade.vue';

const { activeBackendType } = useBackend();
const { list, transactions, loaded, loadFailed, saveFailed, ratesFailed, isSample, load, resetSample } =
  useAcb();

const chosen = ref<string | null>(null);
const selectedSecurity = computed(
  () =>
    chosen.value ??
    list.value.find(holding => holding.shares > 0)?.security ??
    list.value[0]?.security ??
    null,
);
const selectedHolding = computed(() =>
  list.value.find(holding => holding.security === selectedSecurity.value),
);

const formOpen = ref(false);
const formKey = ref(0);
const editing = ref<AcbTransaction | null>(null);
const formSecurity = ref<string | null>(null);
const importing = ref(false);

function select(security: string) {
  chosen.value = security;
}

function openForm(tx: AcbTransaction | null) {
  editing.value = tx;
  formSecurity.value = tx?.security ?? selectedSecurity.value;
  formKey.value++;
  formOpen.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

function addFor(security: string) {
  editing.value = null;
  formSecurity.value = security;
  formKey.value++;
  formOpen.value = true;
  window.scrollTo({ top: 0, behavior: 'smooth' });
}

// load the first time, and again when switching between mock and a real account
watch(
  () => activeBackendType.value,
  () => {
    if (!loaded.value) load();
  },
  { immediate: true },
);
</script>
