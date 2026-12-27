<template>
  <div class="plans">
    <div class="head">
      <span>Plans</span>
      <button type="button" class="refresh" :disabled="loading" @click="reload">
        <RefreshIcon class="ico" :class="{ spin: loading }" aria-hidden="true" />
        {{ loading ? 'Loading' : 'Refresh' }}
      </button>
    </div>
    <ul role="listbox" aria-label="Plans">
      <li v-for="budget in budgets" :key="budget.id">
        <button
          type="button"
          role="option"
          class="plan"
          :aria-selected="budget.id === selectedId"
          @click="pick(budget)"
        >
          <span class="text">
            <span class="name">{{ budget.name }}</span>
            <span class="meta"
              >Since {{ since(budget.firstMonth) }} · updated {{ updated(budget.lastModified) }}</span
            >
          </span>
          <CheckIcon class="check" aria-hidden="true" />
        </button>
      </li>
    </ul>
    <p v-if="!loading && budgets.length === 0" class="empty">No plans found in this YNAB account.</p>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import useBackend from '@/composables/backend';
import { LoadingStatus } from '@/composables/types';
import { dateDifFormat, formatDate } from '@/services/helper';
import type { Budget } from '@/types';
import RefreshIcon from '~icons/ri/refresh-line';
import CheckIcon from '~icons/ri/check-line';

const emit = defineEmits<{ picked: [] }>();
const { activeBackend, budgetSelected } = useBackend();

const budgets = computed(() => activeBackend.value.sortedBudgets.value ?? []);
const selectedId = computed(() => activeBackend.value.selectedBudgetId.value);
const loading = computed(() => activeBackend.value.loadingBudgetsStatus.value === LoadingStatus.loading);

const reload = () => activeBackend.value.loadBudgets();
const since = (month?: string) => (month ? formatDate(month) : 'the start');
const updated = (date?: string) => (date ? dateDifFormat(date).toLowerCase() : 'some time ago');

function pick(budget: Budget) {
  budgetSelected(budget);
  emit('picked');
}
</script>

<style scoped>
.plans {
  display: flex;
  flex-direction: column;
  min-height: 0;
}
.head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  padding: 4px 8px 8px;
  font-size: 12px;
  color: var(--hz-ink3);
}
.refresh {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 28px;
  padding: 0 8px;
  border-radius: 7px;
  color: var(--hz-ink2);
  transition:
    background-color var(--hz-fast) var(--hz-ease),
    color var(--hz-fast) var(--hz-ease);
}
.refresh:hover:not(:disabled) {
  background: var(--hz-s3);
  color: var(--hz-ink);
}
.ico {
  width: 14px;
  height: 14px;
}
.spin {
  animation: hz-spin 1s linear infinite;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow-y: auto;
  overscroll-behavior: contain;
}
.plan {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 52px;
  padding: 8px 10px;
  border-radius: 10px;
  text-align: left;
  transition: background-color var(--hz-fast) var(--hz-ease);
}
.plan:hover {
  background: var(--hz-s3);
}
.text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
}
.name {
  color: var(--hz-ink);
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.meta {
  font-size: 12px;
  color: var(--hz-ink3);
}
.check {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--hz-dawn);
  opacity: 0;
  transition: opacity var(--hz-fast) var(--hz-ease);
}
.plan[aria-selected='true'] .check {
  opacity: 1;
}
.empty {
  padding: 12px 10px;
  font-size: 14px;
  color: var(--hz-ink2);
}
</style>
