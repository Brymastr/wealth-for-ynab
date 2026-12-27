<template>
  <main class="relative min-h-screen overflow-hidden bg-slate-950 text-slate-300 antialiased">
    <!-- soft glow behind the hero -->
    <div
      class="look-glow pointer-events-none absolute inset-x-0 top-0 h-[44rem] bg-[radial-gradient(60rem_30rem_at_70%_-10%,rgba(59,130,246,0.22),transparent),radial-gradient(40rem_24rem_at_10%_10%,rgba(16,185,129,0.10),transparent)]"
      aria-hidden="true"
    ></div>

    <div class="relative">
      <LandingHeader />

      <!-- hero -->
      <section
        class="mx-auto grid max-w-6xl items-center gap-12 px-5 pt-14 pb-20 sm:pt-20 lg:grid-cols-12 lg:gap-10"
      >
        <div class="text-center lg:col-span-5 lg:text-left">
          <p
            class="inline-flex items-center gap-2 rounded-full bg-white/5 px-3 py-1 text-sm font-medium text-slate-300 ring-1 ring-white/10"
          >
            <span class="h-1.5 w-1.5 rounded-full bg-emerald-400" aria-hidden="true"></span>
            Free, and read-only with your YNAB plan
          </p>
          <h1 class="mt-6 text-5xl font-semibold tracking-tight text-white sm:text-6xl">
            Discover your
            <span
              class="look-plain-text bg-linear-to-r from-blue-300 to-emerald-300 bg-clip-text text-transparent"
              >wealth</span
            >
          </h1>
          <p class="mx-auto mt-6 max-w-xl text-lg leading-relaxed text-slate-400 lg:mx-0">
            YNAB shows you this month. Wealth for YNAB shows you the years: your net worth over time, your
            income, and the trends hiding in between.
          </p>
          <div class="mt-8 flex flex-col items-stretch gap-3 sm:flex-row sm:justify-center lg:justify-start">
            <LoginButton class="px-5 py-3 text-base" />
            <a
              class="inline-flex items-center justify-center rounded-lg px-5 py-3 font-semibold text-slate-200 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-white"
              :href="ynabReferral"
              >Sign up for YNAB</a
            >
          </div>
          <p class="mt-5 text-sm text-slate-500" data-testid="canada-note">
            Made in Canada. For now, it's built mainly for Canadians living in Canada.
          </p>
        </div>

        <div class="lg:col-span-7">
          <SampleChart :data="chartData" :options="options" :stats="stats" @shuffle="rebuild" />
        </div>
      </section>

      <!-- features -->
      <section class="mx-auto max-w-6xl px-5 py-20" aria-labelledby="features-title">
        <div class="max-w-2xl">
          <h2 id="features-title" class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
            The long view of your plan
          </h2>
          <p class="mt-4 text-lg text-slate-400">
            For people who already give every dollar a job and want to see where all those jobs are taking
            them.
          </p>
        </div>

        <ul class="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <li
            v-for="feature in features"
            :key="feature.title"
            class="rounded-2xl bg-white/[0.03] p-6 ring-1 ring-white/10 transition hover:bg-white/[0.05]"
          >
            <div
              class="inline-flex h-10 w-10 items-center justify-center rounded-lg bg-blue-400/10 text-xl text-blue-300"
            >
              <component :is="feature.icon" aria-hidden="true" />
            </div>
            <h3 class="mt-5 font-semibold text-white">{{ feature.title }}</h3>
            <p class="mt-2 text-sm leading-relaxed text-slate-400">{{ feature.text }}</p>
          </li>
        </ul>
      </section>

      <!-- how it works -->
      <section class="mx-auto max-w-6xl px-5 py-20" aria-labelledby="steps-title">
        <h2 id="steps-title" class="text-3xl font-semibold tracking-tight text-white sm:text-4xl">
          Up and running in a minute
        </h2>
        <ol class="mt-12 grid gap-8 sm:grid-cols-3">
          <li v-for="(step, i) in steps" :key="step.title" class="border-t border-white/10 pt-6">
            <span class="text-sm font-semibold text-blue-300 tabular-nums">0{{ i + 1 }}</span>
            <h3 class="mt-2 text-lg font-semibold text-white">{{ step.title }}</h3>
            <p class="mt-2 text-slate-400">{{ step.text }}</p>
          </li>
        </ol>
      </section>

      <!-- closing call to action -->
      <section class="mx-auto max-w-6xl px-5 pt-4 pb-24">
        <div
          class="look-flat flex flex-col items-center gap-6 rounded-3xl bg-linear-to-br from-blue-500/15 via-slate-900 to-emerald-500/10 px-6 py-12 text-center ring-1 ring-white/10 sm:px-12 lg:flex-row lg:justify-between lg:text-left"
        >
          <div>
            <h2 class="text-2xl font-semibold tracking-tight text-white sm:text-3xl">
              See where your money is heading
            </h2>
            <p class="mt-2 text-slate-400">Sign in with YNAB and pick a plan. That's it.</p>
          </div>
          <LoginButton class="shrink-0 px-5 py-3 text-base" />
        </div>
      </section>

      <!-- footer -->
      <footer class="border-t border-white/10">
        <div
          class="mx-auto flex max-w-6xl flex-col items-center gap-6 px-5 py-10 text-center sm:flex-row sm:items-start sm:text-left"
        >
          <a
            :href="ynabReferral"
            class="shrink-0 opacity-80 transition hover:opacity-100"
            aria-label="Works with YNAB"
          >
            <WorksWithYnabSvg class="h-12 w-auto" />
          </a>
          <p class="max-w-3xl text-xs leading-relaxed text-slate-500">
            <span class="font-semibold text-slate-400">You Need a Budget</span> and
            <span class="font-semibold text-slate-400">YNAB</span> are registered trademarks of
            <span class="font-semibold text-slate-400">You Need a Budget LLC</span>. Wealth for YNAB is an
            unofficial extension and not affiliated with You Need a Budget LLC.
          </p>
        </div>

        <!-- masthead -->
        <span class="block pb-10 text-center text-sm text-slate-500">
          Made by
          <a
            class="font-medium text-slate-300 transition hover:text-blue-300"
            href="https://github.com/brymastr"
            >Brycen</a
          >
        </span>
      </footer>
    </div>
  </main>
</template>

<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { getOptions, getChartData, getSampleStats } from '@/composables/dummyGraph';
import LandingHeader from '@/components/Landing/LandingHeader.vue';
import LoginButton from '@/components/Landing/LoginButton.vue';
import SampleChart from '@/components/Landing/SampleChart.vue';
import WorksWithYnabSvg from '@/assets/works_with_ynab.vue';
import { useDummyDataApi } from '@/api/DummyDataApi';
import { ynabReferral } from '@/api/constants';
import NetWorthIcon from '~icons/ri/line-chart-line';
import IncomeIcon from '~icons/ri/money-dollar-circle-line';
import TrendsIcon from '~icons/ri/bar-chart-2-line';
import ReadOnlyIcon from '~icons/ri/shield-check-line';

const dummyData = useDummyDataApi();

const features = [
  {
    icon: NetWorthIcon,
    title: 'Net worth over time',
    text: 'Every account in your plan, added up month by month, for whatever dates you pick.',
  },
  {
    icon: IncomeIcon,
    title: 'Recurring income',
    text: 'Finds your paycheques and other steady deposits, then totals them by year.',
  },
  {
    icon: TrendsIcon,
    title: 'Trends',
    text: 'Your best and worst months, your average change, and how often you come out ahead.',
  },
  {
    icon: ReadOnlyIcon,
    title: 'Read-only',
    text: 'You sign in through YNAB, which only grants read access. Nothing in your plan is changed.',
  },
];

const steps = [
  {
    title: 'Sign in with YNAB',
    text: 'No new account or password. YNAB asks you to allow read-only access.',
  },
  { title: 'Pick a plan', text: 'Choose which of your YNAB plans to look at. You can switch any time.' },
  { title: 'See the long view', text: 'Your net worth, income and trends, worked out from your own data.' },
];

// The sample chart gets new made-up numbers on a click, on "New numbers", and every 30 seconds
let interval: ReturnType<typeof setInterval> | undefined;

const series = dummyData.generateNetWorth();
const chartData = ref(getChartData(series));
const stats = ref(getSampleStats(series));
const options = ref(getOptions(rebuild));

function rebuild() {
  const next = dummyData.generateNetWorth();
  chartData.value = getChartData(next);
  stats.value = getSampleStats(next);

  clearInterval(interval);
  interval = setInterval(rebuild, 30000);
}

interval = setInterval(rebuild, 30000);

onBeforeUnmount(() => clearInterval(interval));
</script>
