<template>
  <Card data-testid="room-accounts">
    <p class="px-1 text-lg font-semibold text-white">Which accounts are registered?</p>
    <p class="px-1 pb-3 text-sm text-slate-400">
      I guessed from the account names. Money moved into one of these from another account counts as a
      contribution, and money moved out counts as a withdrawal.
    </p>
    <ul class="divide-y divide-white/5">
      <li
        v-for="account of listedAccounts"
        :key="account.id"
        class="flex flex-wrap items-center justify-between gap-2 px-1 py-2"
      >
        <span class="min-w-0 truncate">
          {{ account.name }}
          <span v-if="account.closed" class="text-sm text-slate-500">(closed)</span>
        </span>
        <div class="flex gap-1" role="group" :aria-label="`Type of ${account.name}`">
          <button
            v-for="option of options"
            :key="option.value"
            type="button"
            class="rounded-full px-3 py-1 text-sm font-medium ring-1 transition"
            :class="
              types[account.id] === option.value
                ? 'bg-blue-400 text-slate-950 ring-blue-400'
                : 'text-slate-400 ring-white/10 hover:bg-white/5 hover:text-white'
            "
            :aria-pressed="types[account.id] === option.value"
            @click="setAccountType(account.id, option.value)"
          >
            {{ option.label }}
          </button>
        </div>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';
import useRoom from '@/composables/room';
import type { RoomType } from '@/types';

const { listedAccounts, types, setAccountType } = useRoom();

const options: { value: RoomType | 'none'; label: string }[] = [
  { value: 'none', label: 'None' },
  { value: 'tfsa', label: 'TFSA' },
  { value: 'rrsp', label: 'RRSP' },
  { value: 'fhsa', label: 'FHSA' },
];
</script>
