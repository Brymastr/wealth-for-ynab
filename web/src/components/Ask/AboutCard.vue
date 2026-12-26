<template>
  <Card class="h-fit text-sm" data-testid="ask-about">
    <p class="px-1 pb-2 text-base font-semibold text-white">How answers work</p>
    <ul class="list-disc space-y-2 pl-5 text-slate-400">
      <template v-if="isSample">
        <li>These are made-up answers for the sample plans. Nothing is sent to Claude.</li>
        <li>On your own plan, Claude reads your question and looks up the numbers it needs from YNAB.</li>
      </template>
      <template v-else>
        <li>
          Claude, an AI model from Anthropic, reads your question and looks up the totals and transactions it
          needs from this plan. Those parts of your plan are sent to Anthropic to write the answer.
        </li>
        <li>Questions and answers aren't saved. They're gone when you reload or start over.</li>
        <li>It looks back to January 1, three years ago. Check anything important in YNAB.</li>
      </template>
    </ul>
  </Card>
</template>

<script setup lang="ts">
import Card from '@/components/General/Card.vue';
import useAsk from '@/composables/ask';

const { isSample } = useAsk();
</script>
