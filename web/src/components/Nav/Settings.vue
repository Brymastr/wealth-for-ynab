<template>
  <div
    class="flex flex-col sm:flex-row items-stretch justify-end divide-y-2 sm:divide-y-0 sm:divide-x-2 divide-blue-400 w-full mx-auto sm:w-min overflow-x-hidden font-thin text-slate-300"
  >
    <!-- left side -->
    <div class="flex sm:flex-col items-end justify-between sm:pr-3 pb-3 sm:pb-0 px-3">
      <div class="flex flex-col sm:items-end">
        <div class="text-5xl sm:text-6xl uppercase leading-none text-white">Settings</div>
        <p class="text-slate-400">Settings persist until logout</p>
      </div>
      <ArrowRightCircleIcon class="text-3xl -mr-1" label="Done" :action="done" size="large" />
    </div>

    <!-- right side -->
    <div class="pt-3 sm:pt-0 sm:pl-3 sm:w-64">
      <div>
        <span class="block text-3xl border-b border-blue-400 px-3 text-white">Misc.</span>
        <SettingsItem :action="toggleBrynab" label="brynab" :enabled="getBrynab" />
        <SettingsItem :action="toggleDummy" label="dummy data" :enabled="isDummy" />
        <SettingsItem :action="toggleLook" label="new look" :enabled="isHorizon" data-testid="new-look" />
      </div>
      <div class="mt-4">
        <span class="block text-3xl border-b border-blue-400 px-3 text-white">Your data</span>
        <button
          type="button"
          class="w-full cursor-pointer rounded-lg px-3 text-left text-lg leading-10 text-rose-300 transition duration-100 ease-out select-none hover:bg-white/5 sm:px-5"
          data-testid="delete-data-link"
          @click="openDelete"
        >
          delete my data
        </button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import ArrowRightCircleIcon from '@/components/Icons/ArrowRightCircleIcon.vue';
import useSettings from '@/composables/settings';
import SettingsItem from '@/components/Nav/SettingsItem.vue';
import useMock from '@/composables/mock';
import useNav from '@/composables/nav';
import useLook from '@/composables/look';
import router from '@/router';

const emit = defineEmits<{ done: [] }>();

const { getBrynab, setBrynab, isDummy, setDummy } = useSettings();

const done = () => emit('done');
// Closes the menu and opens the page that deletes everything kept about the user.
function openDelete() {
  done();
  router.push({ name: 'Delete Data' });
}
const toggleBrynab = () => setBrynab();
const { isMockSession } = useMock();
const { logout } = useNav();
// A mock session has no YNAB login to switch back to, so turning dummy data off signs out instead.
const toggleDummy = () => (isMockSession.value && isDummy.value ? logout() : setDummy());
// The Horizon redesign, side by side with today's look; kept in this browser even after signing out.
const { isHorizon, toggleLook } = useLook();
</script>
