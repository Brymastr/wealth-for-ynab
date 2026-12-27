<template>
  <div class="logo">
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
