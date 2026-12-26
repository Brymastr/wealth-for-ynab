<template>
  <div class="flex flex-col gap-3" data-testid="ask-suggestions">
    <p class="text-lg font-semibold text-white">Ask anything about this plan</p>
    <p class="text-slate-400">
      {{
        isSample
          ? 'On the sample plans, these questions show made-up answers. Sign in with YNAB to ask your own.'
          : 'Ask in your own words, like you would ask a friend who knows your budget. Try one of these:'
      }}
    </p>
    <div class="flex flex-wrap gap-2">
      <button
        v-for="question of suggestedQuestions"
        :key="question"
        type="button"
        class="rounded-full px-3 py-1.5 text-left text-sm text-slate-200 ring-1 ring-white/15 transition hover:bg-white/5 hover:text-white disabled:cursor-wait"
        :disabled="asking"
        data-testid="ask-suggestion"
        @click="ask(question)"
      >
        {{ question }}
      </button>
    </div>
  </div>
</template>

<script setup lang="ts">
import useAsk, { suggestedQuestions } from '@/composables/ask';

const { asking, isSample, ask } = useAsk();
</script>
