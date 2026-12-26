<template>
  <div v-if="isBudgetSelected">
    <!-- header fix -->
    <HeaderFix />

    <AskUtilityBar />

    <section class="grid grid-cols-1 gap-5 py-5 mx-3 xl:container xl:mx-auto lg:grid-cols-3">
      <div class="flex min-w-0 flex-col gap-5 lg:col-span-2">
        <Suggestions v-if="turns.length === 0" />
        <Turn v-for="turn of turns" :key="turn.id" :turn="turn" />
        <QuestionBox />
      </div>
      <AboutCard />
    </section>
  </div>
</template>

<script setup lang="ts">
import useBackend from '@/composables/backend';
import useAsk from '@/composables/ask';

import HeaderFix from '@/components/General/HeaderFix.vue';
import AskUtilityBar from '@/components/Ask/UtilityBar.vue';
import Suggestions from '@/components/Ask/Suggestions.vue';
import Turn from '@/components/Ask/Turn.vue';
import QuestionBox from '@/components/Ask/QuestionBox.vue';
import AboutCard from '@/components/Ask/AboutCard.vue';

const { activeBackend } = useBackend();
const isBudgetSelected = activeBackend.value.isThereASelectedBudget;

const { turns } = useAsk();
</script>
