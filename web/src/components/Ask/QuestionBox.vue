<template>
  <form
    class="flex items-end gap-2 rounded-2xl bg-white/[0.03] p-2 ring-1 ring-white/10 focus-within:ring-blue-400/60"
    @submit.prevent="send"
  >
    <label for="ask-question" class="sr-only">Your question</label>
    <textarea
      id="ask-question"
      ref="input"
      v-model="text"
      rows="2"
      :maxlength="MAX_QUESTION_LENGTH"
      placeholder="Ask about your spending, income, accounts or categories"
      class="min-h-12 flex-1 resize-none bg-transparent px-2 py-1.5 text-base text-white placeholder:text-slate-500 focus:outline-none"
      data-testid="ask-input"
      @keydown.enter.exact.prevent="send"
    ></textarea>
    <button
      type="submit"
      class="inline-flex h-10 shrink-0 items-center gap-2 rounded-xl bg-blue-400 px-4 text-sm font-semibold text-slate-950 transition hover:bg-blue-300 disabled:cursor-not-allowed disabled:bg-white/10 disabled:text-slate-500"
      :disabled="!text.trim() || asking"
      data-testid="ask-send"
    >
      <SendIcon class="text-base" aria-hidden="true" />
      <span class="hidden sm:inline">Ask</span>
      <span class="sr-only sm:hidden">Ask</span>
    </button>
  </form>
</template>

<script setup lang="ts">
import { ref } from 'vue';
import useAsk, { MAX_QUESTION_LENGTH } from '@/composables/ask';
import SendIcon from '~icons/ri/send-plane-2-line';

const { asking, ask } = useAsk();

const text = ref('');
const input = ref<HTMLTextAreaElement>();

function send() {
  const question = text.value.trim();
  if (!question || asking.value) return;
  text.value = '';
  ask(question);
}

defineExpose({ focus: () => input.value?.focus() });
</script>
