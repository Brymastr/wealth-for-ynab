<template>
  <!-- Wealth for YNAB mark: two rising lines, the top one ending on today's value -->
  <svg class="row-span-2 self-center fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
    <polyline
      points="2,17.5 6.5,14.5 10.5,16 17.5,10.5"
      fill="none"
      stroke="currentColor"
      stroke-opacity="0.55"
      stroke-width="1.6"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <polyline
      points="2,12.5 6,7.5 9.3,10.8 12.2,10.8 16.2,4.8"
      fill="none"
      stroke="currentColor"
      stroke-width="2"
      stroke-linecap="round"
      stroke-linejoin="round"
    />
    <circle cx="17.4" cy="3.6" r="1.4" />
    <!-- Canadian maple leaf resting in the chart's dip (landing page only) -->
    <path
      v-if="leaf"
      data-testid="canada-leaf"
      fill="#d52b1e"
      transform="translate(7.395 6.304) scale(0.000699)"
      d="M4890 4430l-45-863a95 95 0 0 1 111-98l859 151-116-320a65 65 0 0 1 20-73l941-762-212-99a65 65 0 0 1-34-79l186-572-542 115a65 65 0 0 1-73-38l-105-247-423 454a65 65 0 0 1-111-57l204-1052-327 189a65 65 0 0 1-91-27l-332-652-332 652a65 65 0 0 1-91 27l-327-189 204 1052a65 65 0 0 1-111 57l-423-454-105 247a65 65 0 0 1-73 38l-542-115 186 572a65 65 0 0 1-34 79l-212 99 941 762a65 65 0 0 1 20 73l-116 320 859-151a95 95 0 0 1 111 98l-45 863z"
    >
      <title>Made in Canada</title>
    </path>
  </svg>
</template>

<script setup lang="ts">
defineProps<{ leaf?: boolean }>();
</script>
