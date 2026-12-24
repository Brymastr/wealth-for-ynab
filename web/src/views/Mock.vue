<template>
  <div
    class="flex h-screen flex-col justify-center bg-slate-950 text-center text-xl font-medium whitespace-nowrap text-slate-300"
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
