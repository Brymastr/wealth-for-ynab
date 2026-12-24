<template>
  <div
    class="h-screen bg-gray-800 text-white text-2xl uppercase whitespace-nowrap flex flex-col text-center justify-center"
  >
    <span>Loading mock data...</span>
  </div>
</template>

<script setup lang="ts">
import { onMounted } from 'vue';
import { useRouter } from 'vue-router';
import useMock from '@/composables/mock';

const router = useRouter();
const { startMockSession } = useMock();

onMounted(async () => {
  await startMockSession();
  router.replace('/app');
});
</script>
