<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap justify-between items-center gap-2 py-2">
        <p class="text-sm text-slate-400">
          Limits from
          <a
            :href="LIMIT_SOURCES.limits"
            target="_blank"
            rel="noopener"
            class="text-blue-300 underline hover:text-blue-200"
            >CRA</a
          >, updated {{ sourceDate }}
        </p>

        <div class="flex items-center gap-1">
          <button
            type="button"
            data-testid="room-accounts-button"
            class="inline-flex h-9 items-center rounded-lg px-3 text-sm font-medium ring-1 transition"
            :class="
              props.accountsOpen
                ? 'bg-blue-400 text-slate-950 ring-blue-400'
                : 'text-slate-300 ring-white/15 hover:bg-white/5 hover:text-white'
            "
            :aria-pressed="props.accountsOpen"
            @click="emit('toggleAccounts')"
          >
            Accounts
          </button>
          <RefreshButton id="reload-room" :loading="loading" @click="loadData">
            {{ loading ? 'Loading...' : 'Refresh' }}
          </RefreshButton>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { format } from 'date-fns';
import RefreshButton from '@/components/General/RefreshButton.vue';
import useRoom from '@/composables/room';
import { LIMITS_SOURCE_DATE, LIMIT_SOURCES } from '@/services/limits';

const props = defineProps<{ accountsOpen: boolean }>();
const emit = defineEmits<{ toggleAccounts: [] }>();

const { loading, loadData } = useRoom();

const sourceDate = format(new Date(`${LIMITS_SOURCE_DATE}T12:00:00`), 'MMM d, yyyy');
</script>
