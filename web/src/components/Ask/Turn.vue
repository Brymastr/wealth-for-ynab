<template>
  <article class="flex flex-col gap-3" data-testid="ask-turn">
    <p
      class="ml-auto max-w-[85%] rounded-2xl rounded-br-md bg-blue-400/15 px-4 py-2 text-white ring-1 ring-blue-400/30"
      data-testid="ask-turn-question"
    >
      {{ turn.question }}
    </p>

    <div class="max-w-[95%] rounded-2xl rounded-bl-md bg-white/[0.03] px-4 py-3 ring-1 ring-white/10">
      <p
        v-if="turn.status === 'asking'"
        class="flex items-center gap-2 text-slate-400"
        data-testid="ask-turn-asking"
      >
        <LoaderIcon class="animate-spin text-blue-300" aria-hidden="true" />
        Looking through your plan...
      </p>

      <p v-else-if="turn.status === 'failed'" class="text-rose-200" data-testid="ask-turn-error">
        {{ turn.error }}
      </p>

      <template v-else>
        <p class="whitespace-pre-line leading-relaxed text-slate-200" data-testid="ask-turn-answer">
          {{ turn.answer }}
        </p>
        <details
          v-if="turn.steps.length > 0"
          class="group mt-3 text-sm text-slate-400"
          data-testid="ask-turn-steps"
        >
          <summary class="flex cursor-pointer list-none items-center gap-1 hover:text-slate-200">
            <ArrowIcon class="transition group-open:rotate-180" aria-hidden="true" />
            What {{ turn.sample ? 'this sample answer is based on' : 'I looked at' }}
          </summary>
          <ul class="mt-2 list-disc space-y-1 pl-6">
            <li v-for="(step, i) of turn.steps" :key="i">{{ step }}</li>
          </ul>
        </details>
      </template>
    </div>
  </article>
</template>

<script setup lang="ts">
import type { AskTurn } from '@/askTypes';
import LoaderIcon from '~icons/ri/loader-4-line';
import ArrowIcon from '~icons/ri/arrow-down-s-line';

defineProps<{ turn: AskTurn }>();
</script>
