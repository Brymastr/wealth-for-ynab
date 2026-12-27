<template>
  <div class="shell" :class="desktop ? 'desktop' : 'phone'">
    <Rail v-if="desktop" />
    <template v-else>
      <PhoneBar />
      <Tabs />
    </template>

    <main class="main">
      <section v-if="!hasPlan && !planless" class="first" aria-labelledby="first-title">
        <h1 id="first-title">Pick a plan</h1>
        <p>Choose which of your YNAB plans to look at. You can switch any time from the plan name.</p>
        <div class="card"><PlanList /></div>
      </section>
      <RouterView v-else v-slot="{ Component, route }">
        <Transition name="hz-page" mode="out-in">
          <component :is="Component" :key="route.name" class="flex h-full flex-col" />
        </Transition>
      </RouterView>
    </main>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import { RouterView, useRoute } from 'vue-router';
import useBackend from '@/composables/backend';
import Rail from './Rail.vue';
import PhoneBar from './PhoneBar.vue';
import Tabs from './Tabs.vue';
import PlanList from './PlanList.vue';

// The Horizon look's frame: a rail on screens 1024px and wider (as wide as the current menu's breakpoint),
// a top bar and bottom tabs below that.
const { activeBackend } = useBackend();
const hasPlan = computed(() => activeBackend.value.isThereASelectedBudget.value);
// Pages that work without a plan: deleting your data shouldn't make you pick one first, and its done message
// shows after the plans are gone.
const route = useRoute();
const planless = computed(() => route.name === 'Delete Data');

const width = ref(window.innerWidth);
const desktop = computed(() => width.value >= 1024);
const onResize = () => (width.value = window.innerWidth);
onMounted(() => window.addEventListener('resize', onResize));
onBeforeUnmount(() => window.removeEventListener('resize', onResize));
</script>

<style scoped>
/* pages keep their own centred container; this keeps a gutter between it, the rail and the window edge */
.desktop .main {
  padding-left: calc(var(--hz-rail) + 32px);
  padding-right: 32px;
}
.phone .main {
  padding-bottom: calc(72px + env(safe-area-inset-bottom, 0px));
}
.first {
  max-width: 480px;
  margin: 0 auto;
  padding: 96px 20px 48px;
}
.phone .first {
  padding-top: calc(var(--hz-bar) + 32px);
}
.first h1 {
  margin: 0 0 8px;
  font-size: 28px;
  font-weight: 500;
  letter-spacing: -0.02em;
  color: var(--hz-ink);
}
.first p {
  margin: 0 0 20px;
  color: var(--hz-ink2);
}
.card {
  padding: 6px;
  border-radius: 14px;
  background: var(--hz-s1);
  box-shadow: inset 0 0 0 1px var(--hz-line);
}
</style>
