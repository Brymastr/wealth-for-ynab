<template>
  <div class="border-b border-white/10 bg-slate-950 text-slate-300">
    <div class="min-h-header px-3 xl:px-0">
      <div class="xl:container mx-auto flex flex-wrap items-center justify-between gap-2 py-2">
        <div class="flex items-center gap-2 text-sm">
          <SparklingIcon class="text-base text-blue-300" aria-hidden="true" />
          <span class="font-medium text-white">Ask your money</span>
          <span
            v-if="isSample"
            class="rounded-full bg-amber-400/10 px-2 py-0.5 text-xs font-medium text-amber-200 ring-1 ring-amber-400/30"
            data-testid="ask-sample-badge"
          >
            Sample answers
          </span>
        </div>

        <div class="flex items-center gap-3 text-sm">
          <span v-if="questionsLeftText" class="text-slate-400" data-testid="ask-questions-left">
            {{ questionsLeftText }}
          </span>
          <button
            v-if="turns.length > 0"
            type="button"
            class="inline-flex h-9 items-center gap-2 rounded-lg px-3 font-medium text-slate-300 transition hover:bg-white/5 hover:text-white disabled:cursor-wait disabled:opacity-50"
            :disabled="asking"
            data-testid="ask-start-over"
            @click="clear"
          >
            <ClearIcon class="text-base" aria-hidden="true" />
            Start over
          </button>
        </div>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue';
import useAsk from '@/composables/ask';
import SparklingIcon from '~icons/ri/sparkling-line';
import ClearIcon from '~icons/ri/chat-delete-line';

const { turns, asking, isSample, questionsLeft, limit, clear } = useAsk();

const questionsLeftText = computed(() => {
  if (isSample.value || questionsLeft.value === null || !limit.value) return '';
  const when = limit.value.period === 'day' ? 'today' : 'this month';
  return `${questionsLeft.value} of ${limit.value.size} questions left ${when}`;
});
</script>
