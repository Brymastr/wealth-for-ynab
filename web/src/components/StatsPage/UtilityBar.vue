<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex items-center justify-between gap-2 py-2">
        <!-- tabs scroll sideways on a phone instead of pushing the page wider -->
        <div
          class="-mx-1 flex min-w-0 gap-1 overflow-x-auto px-1 py-0.5"
          role="tablist"
          data-testid="stats-tabs"
        >
          <button
            v-for="tab of STATS_VIEWS"
            :key="tab.id"
            type="button"
            role="tab"
            :aria-selected="tab.id === props.view"
            :data-testid="`stats-tab-${tab.id}`"
            class="shrink-0 rounded-lg px-3 py-1.5 text-sm font-medium whitespace-nowrap transition"
            :class="
              tab.id === props.view
                ? 'bg-blue-400 text-slate-950'
                : 'text-slate-400 hover:bg-white/5 hover:text-white'
            "
            @click="open(tab.id)"
          >
            <span class="lg:hidden">{{ tab.short }}</span>
            <span class="hidden lg:inline">{{ tab.label }}</span>
          </button>
        </div>
        <RefreshButton id="reload-stats" class="shrink-0" :loading="loading" @click="load">
          {{ loading ? 'Loading...' : reloadText }}
        </RefreshButton>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { useRouter } from 'vue-router';
import RefreshButton from '@/components/General/RefreshButton.vue';
import useStats from '@/composables/stats';
import { STATS_VIEWS, type StatsView } from './views';

const props = defineProps<{ view: StatsView }>();
const router = useRouter();
const { loading, reloadText, load } = useStats();

function open(view: StatsView) {
  router.replace({ name: 'Stats', params: { view } });
}
</script>
