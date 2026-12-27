<template>
  <nav class="tabs" aria-label="Pages">
    <div class="row">
      <span class="ind" :style="{ transform: `translateX(${active * 100}%)` }" aria-hidden="true"></span>
      <RouterLink
        v-for="link in phoneTabs"
        :key="link.name"
        :to="{ name: link.name }"
        class="tab"
        :class="{ on: route.name === link.name }"
        :aria-current="route.name === link.name ? 'page' : undefined"
      >
        <component :is="link.icon" class="ico" aria-hidden="true" />
        {{ link.label }}
      </RouterLink>
      <button
        type="button"
        class="tab"
        :class="{ on: inMore }"
        aria-haspopup="dialog"
        :aria-expanded="moreOpen"
        @click="moreOpen = true"
      >
        <MoreIcon class="ico" aria-hidden="true" />
        More
      </button>
    </div>

    <Sheet :open="moreOpen" label="More" @close="moreOpen = false">
      <RouterLink
        v-for="link in phoneMore"
        :key="link.name"
        :to="{ name: link.name }"
        class="more"
        :class="{ on: route.name === link.name }"
        @click="moreOpen = false"
      >
        <component :is="link.icon" class="ico" aria-hidden="true" />
        {{ link.label }}
      </RouterLink>
      <div class="split"></div>
      <SettingsList />
    </Sheet>
  </nav>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import Sheet from './Sheet.vue';
import SettingsList from './SettingsList.vue';
import { phoneMore, phoneTabs } from './links';
import MoreIcon from '~icons/ri/more-line';

const route = useRoute();
const moreOpen = ref(false);
// a link in the sheet (like Delete my data) goes to another page; the sheet closes behind it
watch(
  () => route.fullPath,
  () => (moreOpen.value = false),
);

const inMore = computed(() => phoneMore.some(link => link.name === route.name));
// the lit pill sits under the current tab, or under More for a page that lives there
const active = computed(() => {
  const index = phoneTabs.findIndex(link => link.name === route.name);
  return index === -1 ? phoneTabs.length : index;
});
</script>

<style scoped>
.tabs {
  position: fixed;
  inset: auto 0 0 0;
  z-index: 40;
  padding: 6px 6px calc(6px + env(safe-area-inset-bottom, 0px));
  background: rgb(9 9 10 / 0.92);
  backdrop-filter: blur(12px);
  border-top: 1px solid var(--hz-line);
}
.row {
  position: relative;
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
}
.ind {
  position: absolute;
  top: 0;
  bottom: 0;
  left: 0;
  width: 20%;
  padding: 0 4px;
  transition: transform 340ms var(--hz-ease);
}
.ind::before {
  content: '';
  display: block;
  height: 100%;
  border-radius: 12px;
  background: var(--hz-s2);
}
.tab {
  position: relative;
  z-index: 1;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 3px;
  height: 52px;
  font-size: 11px;
  color: var(--hz-ink3);
  transition: color var(--hz-fast) var(--hz-ease);
}
.tab.on {
  color: var(--hz-ink);
}
.ico {
  width: 20px;
  height: 20px;
}
.tab.on .ico {
  color: var(--hz-dawn);
}
.more {
  display: flex;
  align-items: center;
  gap: 12px;
  height: 48px;
  padding: 0 10px;
  border-radius: 10px;
  font-size: 15px;
  color: var(--hz-ink);
}
.more .ico {
  color: var(--hz-ink3);
}
.more.on .ico {
  color: var(--hz-dawn);
}
.split {
  height: 1px;
  margin: 8px 0;
  background: var(--hz-line);
}
</style>
