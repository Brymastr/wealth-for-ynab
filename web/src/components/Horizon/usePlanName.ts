import { computed } from 'vue';
import useBackend from '@/composables/backend';
import { BackendType } from '@/composables/types';

/** The plan's name for the rail and the phone bar, and whether its numbers are made up. */
export default function usePlanName() {
  const { activeBackend, activeBackendType } = useBackend();
  return {
    planName: computed(() => activeBackend.value.selectedBudgetName.value ?? 'Pick a plan'),
    isDummy: computed(() => activeBackendType.value === BackendType.dummy),
  };
}
