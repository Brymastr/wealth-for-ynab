import { computed, onBeforeUnmount, onMounted, ref } from 'vue';

/** True on screens 1024px and wider, where Horizon shows its rail; the same breakpoint as the Shell's. */
export default function useWide() {
  const width = ref(window.innerWidth);
  const onResize = () => (width.value = window.innerWidth);
  onMounted(() => window.addEventListener('resize', onResize));
  onBeforeUnmount(() => window.removeEventListener('resize', onResize));
  return computed(() => width.value >= 1024);
}
