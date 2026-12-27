<template>
  <header class="bar">
    <button
      type="button"
      class="plan"
      aria-haspopup="dialog"
      :aria-expanded="sheet === 'plans'"
      data-testid="plan-button"
      @click="sheet = 'plans'"
    >
      <span class="mark"><LogoMark /></span>
      <span class="text">
        <span class="name">{{ planName }}</span>
        <span v-if="isDummy" class="sub" data-testid="mock-badge">Mock data</span>
      </span>
      <ChevronIcon class="ico" aria-hidden="true" />
    </button>
    <button type="button" class="account" aria-label="Settings" @click="sheet = 'settings'">
      <UserIcon class="ico" aria-hidden="true" />
    </button>

    <Sheet :open="sheet === 'plans'" label="Plans" @close="sheet = null">
      <PlanList @picked="sheet = null" />
    </Sheet>
    <Sheet :open="sheet === 'settings'" label="Settings" @close="sheet = null">
      <SettingsList />
    </Sheet>
  </header>
</template>

<script setup lang="ts">
import { ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import LogoMark from '@/assets/logo.vue';
import PlanList from './PlanList.vue';
import SettingsList from './SettingsList.vue';
import Sheet from './Sheet.vue';
import usePlanName from './usePlanName';
import ChevronIcon from '~icons/ri/arrow-down-s-line';
import UserIcon from '~icons/ri/user-line';

const { planName, isDummy } = usePlanName();
const sheet = ref<'plans' | 'settings' | null>(null);
// a link in a sheet (like Delete my data) goes to another page; the sheet closes behind it
const route = useRoute();
watch(
  () => route.fullPath,
  () => (sheet.value = null),
);
</script>

<style scoped>
.bar {
  position: fixed;
  inset: 0 0 auto 0;
  z-index: 40;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  height: var(--hz-bar);
  padding: env(safe-area-inset-top, 0px) 12px 0 8px;
  background: rgb(13 13 14 / 0.92);
  backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--hz-line);
}
.plan {
  display: flex;
  align-items: center;
  gap: 8px;
  min-width: 0;
  height: 44px;
  padding: 0 10px 0 6px;
  border-radius: 10px;
  transition: background-color var(--hz-fast) var(--hz-ease);
}
.plan:active {
  background: var(--hz-s2);
}
.mark {
  display: grid;
  place-items: center;
  width: 26px;
  height: 26px;
  flex: none;
  color: var(--hz-dawn);
}
.mark :deep(svg) {
  width: 18px;
  height: 18px;
}
.text {
  display: flex;
  flex-direction: column;
  min-width: 0;
  text-align: left;
  line-height: 1.2;
}
.name {
  font-size: 16px;
  font-weight: 500;
  color: var(--hz-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sub {
  font-size: 11px;
  color: var(--hz-ink3);
}
.ico {
  width: 18px;
  height: 18px;
  flex: none;
  color: var(--hz-ink2);
}
.account {
  display: grid;
  place-items: center;
  width: 44px;
  height: 44px;
  flex: none;
  border-radius: 22px;
  background: var(--hz-s2);
}
</style>
