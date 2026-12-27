<template>
  <div>
    <HeaderFix />

    <section class="mx-3 max-w-2xl py-8 sm:mx-auto" aria-labelledby="delete-title" data-testid="delete-data">
      <template v-if="status === 'deleted'">
        <h1 id="delete-title" class="text-3xl font-light text-white">Your data is deleted</h1>
        <p class="mt-3 text-slate-300">
          {{
            hadAccount
              ? "Everything wealth for ynab kept about you is gone, and you're signed out. Signing in again starts fresh."
              : 'The sample data is cleared from this browser, and the sample session is closed.'
          }}
        </p>
        <button
          type="button"
          class="mt-6 rounded-lg bg-slate-800 px-4 py-2 text-white ring-1 ring-slate-600 transition hover:bg-slate-700"
          @click="goHome"
        >
          Back to the home page
        </button>
      </template>

      <template v-else>
        <h1 id="delete-title" class="text-3xl font-light text-white">Delete my data</h1>
        <p class="mt-3 text-slate-300">
          <template v-if="hasAccount">
            This deletes everything wealth for ynab keeps about you and signs you out. It can't be undone.
            Nothing changes in YNAB itself.
          </template>
          <template v-else>
            You're looking at sample data, which was never sent anywhere. This clears it from this browser and
            closes the sample session.
          </template>
        </p>

        <h2 class="mt-6 text-lg font-medium text-white">What gets deleted</h2>
        <ul class="mt-2 list-disc space-y-1 pl-5 text-slate-300" data-testid="delete-list">
          <li>Your sign-in and the access YNAB gave this app</li>
          <li>Contribution room and stats settings you saved for each plan</li>
          <li>Capital gains trades you saved</li>
          <li v-if="features.questrade">Your Questrade connection</li>
          <li v-if="features.ask">How many questions you've asked this day and month</li>
          <li>The copies of your plans and settings kept in this browser</li>
        </ul>
        <p class="mt-3 text-sm text-slate-400">
          Your YNAB transactions are read live and never stored<template v-if="features.ask"
            >, and neither are questions you ask or their answers</template
          >. Server logs hold no account details and are deleted after 30 days.
        </p>

        <form
          class="mt-6 rounded-xl bg-slate-900/60 p-4 ring-1 ring-slate-700"
          @submit.prevent="confirmDelete"
        >
          <label for="delete-confirm" class="block text-slate-300">
            Type <span class="font-mono text-white">delete</span> to confirm
          </label>
          <input
            id="delete-confirm"
            v-model="typed"
            type="text"
            autocomplete="off"
            autocapitalize="off"
            spellcheck="false"
            class="mt-2 w-full rounded-lg bg-slate-950 px-3 py-2 text-white ring-1 ring-slate-600 outline-none focus:ring-2 focus:ring-rose-400 sm:w-64"
            data-testid="delete-confirm"
          />

          <p v-if="status === 'failed'" class="mt-3 text-sm text-amber-200" role="alert">
            I couldn't delete your data, so nothing was removed. Try again in a minute.
          </p>
          <p v-else-if="status === 'signed-out'" class="mt-3 text-sm text-amber-200" role="alert">
            Your sign-in has run out, so I couldn't delete anything. Sign in again, then come back here.
          </p>

          <div class="mt-4 flex flex-wrap items-center gap-3">
            <button
              type="submit"
              :disabled="!confirmed || status === 'deleting'"
              class="rounded-lg bg-rose-600 px-4 py-2 font-medium text-white transition enabled:hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-40"
              data-testid="delete-submit"
            >
              {{ status === 'deleting' ? 'Deleting…' : 'Delete my data' }}
            </button>
            <button type="button" class="px-2 py-2 text-slate-300 hover:text-white" @click="cancel">
              Cancel
            </button>
          </div>
        </form>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import router from '@/router';
import HeaderFix from '@/components/General/HeaderFix.vue';
import useDeleteData from '@/composables/deleteData';
import { features } from '@/features';

const { status, hasAccount, deleteMyData, resetStatus } = useDeleteData();

const typed = ref('');
const confirmed = computed(() => typed.value.trim().toLowerCase() === 'delete');
// Remembered for the done message, since deleting signs out.
const hadAccount = ref(false);

onMounted(resetStatus);

async function confirmDelete() {
  if (!confirmed.value) return;
  hadAccount.value = hasAccount.value;
  await deleteMyData();
}

function cancel() {
  router.push({ name: 'Net Worth' });
}

function goHome() {
  resetStatus();
  router.replace({ name: 'Landing' });
}
</script>
