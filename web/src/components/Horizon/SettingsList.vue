<template>
  <div class="settings">
    <div class="head">Settings</div>
    <button
      v-for="row in rows"
      :key="row.label"
      type="button"
      role="switch"
      class="row"
      :aria-checked="row.on"
      :data-testid="row.testId"
      @click="row.toggle"
    >
      <span class="label">
        {{ row.label }}
        <span class="hint">{{ row.hint }}</span>
      </span>
      <span class="switch" aria-hidden="true"></span>
    </button>
    <RouterLink :to="{ name: 'Delete Data' }" class="row danger" data-testid="delete-data-link">
      <DeleteIcon class="ico" aria-hidden="true" />
      Delete my data
    </RouterLink>
    <button type="button" class="row out" @click="logout">
      <SignOutIcon class="ico" aria-hidden="true" />
      Sign out
    </button>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import useSettings from '@/composables/settings';
import useMock from '@/composables/mock';
import useNav from '@/composables/nav';
import useLook from '@/composables/look';
import SignOutIcon from '~icons/ri/logout-box-r-line';
import DeleteIcon from '~icons/ri/delete-bin-line';
import { RouterLink } from 'vue-router';

const { getBrynab, setBrynab, isDummy, setDummy } = useSettings();
const { isMockSession } = useMock();
const { logout } = useNav();
const { isHorizon, toggleLook } = useLook();

// A mock session has no YNAB login to switch back to, so turning dummy data off signs out instead.
const toggleDummy = () => (isMockSession.value && isDummy.value ? logout() : setDummy());

const rows = computed(() => [
  {
    label: 'New look',
    hint: 'Horizon, the redesign',
    on: isHorizon.value,
    toggle: toggleLook,
    testId: 'new-look',
  },
  {
    label: 'Dummy data',
    hint: 'Made-up numbers',
    on: isDummy.value,
    toggle: toggleDummy,
    testId: 'dummy-data',
  },
  { label: 'brynab', hint: 'Experimental', on: getBrynab.value, toggle: () => setBrynab(), testId: 'brynab' },
]);
</script>

<style scoped>
.head {
  padding: 4px 8px 8px;
  font-size: 12px;
  color: var(--hz-ink3);
}
.row {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  min-height: 48px;
  padding: 6px 10px;
  border-radius: 10px;
  text-align: left;
  color: var(--hz-ink);
  transition: background-color var(--hz-fast) var(--hz-ease);
}
.row:hover {
  background: var(--hz-s3);
}
.label {
  display: flex;
  flex: 1;
  flex-direction: column;
}
.hint {
  font-size: 12px;
  color: var(--hz-ink3);
}
.switch {
  position: relative;
  flex: none;
  width: 34px;
  height: 20px;
  border-radius: 10px;
  background: var(--hz-s3);
  box-shadow: inset 0 0 0 1px var(--hz-line2);
  transition: background-color 180ms var(--hz-ease);
}
.switch::after {
  content: '';
  position: absolute;
  top: 3px;
  left: 3px;
  width: 14px;
  height: 14px;
  border-radius: 7px;
  background: var(--hz-ink2);
  transition:
    transform 220ms var(--hz-ease),
    background-color 180ms var(--hz-ease);
}
.row[aria-checked='true'] .switch {
  background: var(--hz-dawn);
}
.row[aria-checked='true'] .switch::after {
  transform: translateX(14px);
  background: var(--hz-on-dawn);
}
.out {
  margin-top: 4px;
  border-top: 1px solid var(--hz-line);
  border-radius: 0 0 10px 10px;
  color: var(--hz-ink2);
}
.danger {
  margin-top: 4px;
  border-top: 1px solid var(--hz-line);
  border-radius: 0;
  color: rgb(253 164 175);
}
.danger + .out {
  margin-top: 0;
}
.ico {
  width: 18px;
  height: 18px;
}
</style>
