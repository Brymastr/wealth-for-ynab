<template>
  <div class="logo">
    <svg class="row-span-2 self-center fill-current" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
      <polyline
        points="2,16 6.5,9 9.8,12.8 12.6,12.8 16.6,6.4"
        fill="none"
        stroke="currentColor"
        stroke-width="2"
        stroke-linecap="round"
        stroke-linejoin="round"
      />
      <circle cx="17.6" cy="5" r="1.4" />
    </svg>
    <div>
      <span class="text-5xl">br</span
      ><span class="leading-none font-semibold text-7xl tracking-tight">YNAB</span>
    </div>
  </div>
</template>

<style scoped>
.logo {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, min-content));
  max-height: 96px;
  column-gap: 4px;
}

.logo > svg {
  min-width: 70px;
}
</style>
