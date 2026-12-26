<template>
  <p v-if="!review" class="px-1 py-5 text-lg text-slate-400">
    Your year in review shows up once this plan has a finished month.
  </p>

  <div v-else class="flex flex-col gap-5">
    <div class="flex flex-wrap items-center justify-between gap-3">
      <div class="flex flex-wrap gap-1" role="group" aria-label="Year">
        <button
          v-for="option of years"
          :key="option"
          type="button"
          class="rounded-lg px-3 py-1.5 text-sm font-medium ring-1 transition"
          :class="
            option === review.year
              ? 'bg-blue-400 text-slate-950 ring-blue-400'
              : 'text-slate-300 ring-white/15 hover:bg-white/5 hover:text-white'
          "
          @click="pickedYear = option"
        >
          {{ option }}
        </button>
      </div>
      <div class="flex flex-wrap items-center gap-3">
        <label class="flex items-center gap-2 text-sm text-slate-300">
          <input v-model="hideAmounts" type="checkbox" class="accent-blue-400" data-testid="hide-amounts" />
          Hide dollar amounts
        </label>
        <button
          type="button"
          class="rounded-lg px-3 py-1.5 text-sm font-medium text-slate-200 ring-1 ring-white/15 hover:bg-white/5"
          data-testid="copy-review"
          @click="copy"
        >
          {{ copied ? 'Copied' : 'Copy summary' }}
        </button>
      </div>
    </div>

    <!-- the recap card: laid out to be screenshotted and shared -->
    <div
      class="rounded-3xl bg-gradient-to-br from-blue-500/20 via-slate-900 to-emerald-500/15 p-5 ring-1 ring-white/10 sm:p-8"
      data-testid="review-card"
    >
      <p class="text-sm font-medium tracking-wide text-blue-200 uppercase">
        {{ review.year }}
        {{ review.soFar ? `so far, through ${monthName(review.throughMonth)}` : 'in review' }}
      </p>
      <p
        class="pt-2 text-4xl font-semibold tracking-tight text-white sm:text-5xl"
        data-testid="review-change"
      >
        Net worth {{ changeHeadline }}
      </p>
      <p class="pt-2 text-slate-300">{{ startLine }}</p>

      <div class="grid grid-cols-2 gap-4 pt-6 sm:grid-cols-4">
        <div v-for="tile of tiles" :key="tile.label">
          <p class="text-sm text-slate-400">{{ tile.label }}</p>
          <p class="text-2xl font-semibold text-white tabular-nums">{{ tile.value }}</p>
        </div>
      </div>

      <div class="pt-6">
        <p class="pb-2 text-sm font-medium text-slate-400">Where the money went</p>
        <ol class="flex flex-col gap-2">
          <li
            v-for="(category, i) of review.topCategories"
            :key="category.id"
            class="flex items-center gap-3"
          >
            <span class="w-5 text-right text-sm text-slate-500 tabular-nums">{{ i + 1 }}</span>
            <span class="min-w-0 flex-1 truncate text-slate-200">{{ category.name }}</span>
            <span class="text-sm text-slate-300 tabular-nums">
              {{ hideAmounts ? percent(category.share) : money(category.spent) }}
            </span>
          </li>
        </ol>
      </div>

      <p class="pt-6 text-sm text-slate-400">Made with Wealth for YNAB</p>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue';
import useStats from '@/composables/stats';
import { defaultReviewYear, reviewYears, yearInReview, type YearReview } from '@/services/stats';
import { money, monthLabel, monthName, percent, signedMoney, signedPercent } from './format';

const { data, groups } = useStats();

const months = computed(() => data.value?.months ?? []);
const years = computed(() => reviewYears(months.value));
const pickedYear = ref<number | null>(null);
const year = computed(() =>
  pickedYear.value !== null && years.value.includes(pickedYear.value)
    ? pickedYear.value
    : defaultReviewYear(months.value),
);
const review = computed<YearReview | null>(() =>
  year.value === null
    ? null
    : yearInReview(months.value, groups.value, data.value?.categories ?? [], year.value),
);

const hideAmounts = ref(false);
const copied = ref(false);

const changeHeadline = computed(() => {
  const r = review.value as YearReview;
  if (hideAmounts.value) {
    if (r.changeShare === null) return r.change >= 0 ? 'went up' : 'went down';
    return `${r.change >= 0 ? 'up' : 'down'} ${percent(Math.abs(r.changeShare))}`;
  }
  return `${r.change >= 0 ? 'up' : 'down'} ${money(Math.abs(r.change))}`;
});

const startLine = computed(() => {
  const r = review.value as YearReview;
  const from =
    r.startMonth === `${r.year - 1}-12`
      ? `the end of ${r.year - 1}`
      : `${monthLabel(r.startMonth)}, when this plan starts`;
  if (hideAmounts.value) return `Since ${from}.`;
  return `From ${money(r.startWorth)} at ${from} to ${money(r.endWorth)}.`;
});

const tiles = computed(() => {
  const r = review.value as YearReview;
  const best = r.bestMonth;
  const biggest = r.biggestSpendingMonth;
  return [
    { label: 'Savings rate', value: percent(r.savingsRate) },
    { label: 'Income', value: hideAmounts.value ? '•••' : money(r.income) },
    {
      label: 'Best month',
      value: best
        ? `${monthName(best.month).slice(0, 3)}${hideAmounts.value ? '' : ` ${signedMoney(best.change)}`}`
        : '–',
    },
    {
      label: 'Biggest spending month',
      value: biggest ? monthName(biggest.month) : '–',
    },
  ];
});

function summaryText(r: YearReview) {
  const hide = hideAmounts.value;
  const title = `My ${r.year}${r.soFar ? ` so far (through ${monthName(r.throughMonth)})` : ''} with Wealth for YNAB`;
  const lines = [
    title,
    `Net worth: ${changeHeadline.value}${!hide && r.changeShare !== null ? ` (${signedPercent(r.changeShare)})` : ''}`,
    `Savings rate: ${percent(r.savingsRate)}`,
  ];
  if (!hide) lines.push(`Income: ${money(r.income)}, spending: ${money(r.spending)}`);
  if (r.topCategories.length > 0) {
    const top = r.topCategories.slice(0, 3).map(c => `${c.name} ${hide ? percent(c.share) : money(c.spent)}`);
    lines.push(`Top spending: ${top.join(', ')}`);
  }
  if (r.bestMonth) lines.push(`Best month: ${monthName(r.bestMonth.month)}`);
  return lines.join('\n');
}

async function copy() {
  try {
    await navigator.clipboard.writeText(summaryText(review.value as YearReview));
    copied.value = true;
    setTimeout(() => (copied.value = false), 2000);
  } catch (e) {
    console.warn('Could not copy the summary', e);
  }
}
</script>
