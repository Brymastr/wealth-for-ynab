<template>
  <aside class="rail" aria-label="Main menu">
    <div ref="planWrap" class="anchor">
      <button
        type="button"
        class="planbtn"
        aria-haspopup="dialog"
        :aria-expanded="openPanel === 'plans'"
        data-testid="plan-button"
        @click="toggle('plans')"
      >
        <span class="mark"><LogoMark /></span>
        <span class="text">
          <span class="name">{{ planName }}</span>
          <span class="sub" :data-testid="isDummy ? 'mock-badge' : undefined">{{
            isDummy ? 'Mock data' : 'Plan'
          }}</span>
        </span>
        <ChevronIcon class="ico" aria-hidden="true" />
      </button>
      <Transition name="hz-pop">
        <div v-if="openPanel === 'plans'" class="pop down" role="dialog" aria-label="Plans">
          <PlanList @picked="openPanel = null" />
        </div>
      </Transition>
    </div>

    <nav aria-label="Pages">
      <div v-for="group in railGroups" :key="group.title" class="group">
        <div class="gtitle">{{ group.title }}</div>
        <RouterLink
          v-for="link in group.links"
          :key="link.name"
          :to="{ name: link.name }"
          class="link"
          :class="{ on: route.name === link.name }"
          :aria-current="route.name === link.name ? 'page' : undefined"
        >
          <component :is="link.icon" class="ico" aria-hidden="true" />
          {{ link.label }}
        </RouterLink>
      </div>
    </nav>

    <div ref="settingsWrap" class="anchor foot">
      <Transition name="hz-pop-up">
        <div v-if="openPanel === 'settings'" class="pop up" role="dialog" aria-label="Settings">
          <SettingsList />
        </div>
      </Transition>
      <button
        type="button"
        class="link"
        :class="{ on: openPanel === 'settings' }"
        aria-haspopup="dialog"
        :aria-expanded="openPanel === 'settings'"
        @click="toggle('settings')"
      >
        <SettingsIcon class="ico" aria-hidden="true" />
        Settings
      </button>
    </div>
  </aside>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import LogoMark from '@/assets/logo.vue';
import PlanList from './PlanList.vue';
import SettingsList from './SettingsList.vue';
import usePlanName from './usePlanName';
import { railGroups } from './links';
import ChevronIcon from '~icons/ri/arrow-down-s-line';
import SettingsIcon from '~icons/ri/settings-3-line';

const route = useRoute();
const { planName, isDummy } = usePlanName();

const openPanel = ref<'plans' | 'settings' | null>(null);
const planWrap = ref<HTMLElement | null>(null);
const settingsWrap = ref<HTMLElement | null>(null);

// a link in a panel (like Delete my data) goes to another page; the panel closes behind it
watch(
  () => route.fullPath,
  () => (openPanel.value = null),
);

const toggle = (panel: 'plans' | 'settings') => (openPanel.value = openPanel.value === panel ? null : panel);

// a press anywhere else, or Escape, closes the open panel
function onPointer(event: PointerEvent) {
  const target = event.target as Node;
  if (planWrap.value?.contains(target) || settingsWrap.value?.contains(target)) return;
  openPanel.value = null;
}
function onKey(event: KeyboardEvent) {
  if (event.key === 'Escape') openPanel.value = null;
}
onMounted(() => {
  document.addEventListener('pointerdown', onPointer);
  document.addEventListener('keydown', onKey);
});
onBeforeUnmount(() => {
  document.removeEventListener('pointerdown', onPointer);
  document.removeEventListener('keydown', onKey);
});
</script>

<style scoped>
.rail {
  position: fixed;
  inset: 0 auto 0 0;
  z-index: 40;
  display: flex;
  flex-direction: column;
  width: var(--hz-rail);
  padding: 12px 10px;
  background: var(--hz-d0);
  border-right: 1px solid var(--hz-line);
}
.anchor {
  position: relative;
}
.planbtn {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 48px;
  padding: 0 10px;
  border-radius: 10px;
  text-align: left;
  transition: background-color var(--hz-fast) var(--hz-ease);
}
.planbtn:hover,
.planbtn[aria-expanded='true'] {
  background: var(--hz-s2);
}
.mark {
  display: grid;
  place-items: center;
  width: 28px;
  height: 28px;
  flex: none;
  border-radius: 8px;
  background: var(--hz-s3);
  color: var(--hz-dawn);
}
.mark :deep(svg) {
  width: 16px;
  height: 16px;
}
.text {
  display: flex;
  flex: 1;
  flex-direction: column;
  min-width: 0;
  line-height: 1.25;
}
.name {
  font-weight: 500;
  color: var(--hz-ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.sub {
  font-size: 12px;
  color: var(--hz-ink3);
}
.ico {
  width: 16px;
  height: 16px;
  flex: none;
}
nav {
  flex: 1;
  overflow-y: auto;
}
.group {
  margin-top: 24px;
}
.gtitle {
  padding: 0 10px 6px;
  font-size: 12px;
  color: var(--hz-ink3);
}
.link {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 36px;
  margin-bottom: 2px;
  padding: 0 10px;
  border-radius: 8px;
  font-size: 14px;
  color: var(--hz-ink2);
  transition:
    background-color var(--hz-fast) var(--hz-ease),
    color var(--hz-fast) var(--hz-ease);
}
.link:hover {
  color: var(--hz-ink);
  background: var(--hz-s1);
}
.link.on {
  color: var(--hz-ink);
  background: var(--hz-s2);
  box-shadow: inset 0 1px 0 rgb(255 255 255 / 0.05);
}
.link.on .ico {
  color: var(--hz-dawn);
}
.foot {
  padding-top: 8px;
  border-top: 1px solid var(--hz-line);
}
.pop {
  position: absolute;
  left: 0;
  z-index: 50;
  width: 300px;
  max-height: min(70vh, 520px);
  display: flex;
  flex-direction: column;
  padding: 6px;
  border-radius: 14px;
  background: var(--hz-s2);
  box-shadow:
    0 0 0 1px var(--hz-line2),
    0 16px 40px rgb(0 0 0 / 0.5);
}
.pop.down {
  top: 56px;
}
.pop.up {
  bottom: calc(100% + 8px);
}
</style>
