<template>
  <nav
    class="fixed top-0 z-30 w-full overflow-y-hidden border-b border-white/10 text-slate-300 transition-height duration-300 ease-in-out"
    :class="[
      navVisibility,
      navVisibility === 'open'
        ? 'bg-slate-950 bg-[radial-gradient(60rem_30rem_at_70%_-10%,rgba(59,130,246,0.18),transparent),radial-gradient(40rem_24rem_at_10%_10%,rgba(16,185,129,0.08),transparent)]'
        : 'bg-slate-950/90 backdrop-blur',
    ]"
  >
    <DesktopNav v-if="width > 640" />
    <MobileNav v-else />
  </nav>
</template>

<script lang="ts" setup>
import { onBeforeUnmount, onMounted, ref, watch } from 'vue';
import useNav from '@/composables/nav';
import DesktopNav from '@/components/Nav/Desktop.vue';
import MobileNav from '@/components/Nav/Mobile.vue';
import useBackend from '@/composables/backend';

const { activeBackend } = useBackend();
const { firstUse, navVisibility } = useNav();

watch(
  () => activeBackend?.value.isThereASelectedBudget.value,
  newValue => {
    if (newValue === false) firstUse();
  },
);

if (!activeBackend?.value?.isThereASelectedBudget.value) {
  firstUse();
}

const width = ref<number>(window.innerWidth);

function onResize() {
  width.value = window.innerWidth;
}

onMounted(() => {
  window.addEventListener('resize', onResize);
});

onBeforeUnmount(() => {
  window.removeEventListener('resize', onResize);
});
</script>

<style>
@reference '../../assets/styles/index.css';

nav.open {
  height: 100%;
  /* the visible screen on phones, whether or not the browser's address bar is showing */
  height: 100dvh;
}

nav.mobile {
  height: 126px;
}

nav.closed {
  @apply h-header;
}
</style>
