<template>
  <Card>
    <p class="px-1 text-lg font-semibold text-white">How accounts are grouped</p>
    <p class="px-1 pb-3 text-sm text-slate-400">
      Picked from each account's type and name. Change any that are wrong, and they're saved to your account.
    </p>
    <ul class="divide-y divide-white/5">
      <li
        v-for="account of accounts"
        :key="account.id"
        class="flex flex-wrap items-center justify-between gap-2 px-1 py-2"
        :data-testid="`group-row-${account.id}`"
      >
        <div class="min-w-0">
          <p class="truncate text-slate-200">{{ account.name }}</p>
          <p class="text-sm text-slate-500 tabular-nums">{{ money(account.balance) }}</p>
        </div>
        <select
          class="rounded-lg bg-slate-900 px-2 py-1.5 text-sm text-slate-200 ring-1 ring-white/15"
          :value="groups[account.id]"
          :aria-label="`Group for ${account.name}`"
          @change="pick(account.id, ($event.target as HTMLSelectElement).value as AccountGroup)"
        >
          <option v-for="group of ACCOUNT_GROUPS" :key="group" :value="group">{{ groupLabel[group] }}</option>
        </select>
      </li>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import Card from '@/components/General/Card.vue';
import useStats from '@/composables/stats';
import { ACCOUNT_GROUPS, groupLabel } from '@/services/stats';
import type { AccountGroup } from '@/statsTypes';
import { money } from './format';

const { data, settings, groups, save } = useStats();

const accounts = computed(() =>
  (data.value?.accounts ?? []).filter(account => !account.closed || account.balance !== 0),
);

function pick(accountId: string, group: AccountGroup) {
  save({ accountGroups: { ...settings.value.accountGroups, [accountId]: group } });
}
</script>
