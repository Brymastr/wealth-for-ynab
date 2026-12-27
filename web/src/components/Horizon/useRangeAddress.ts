import { onMounted, watch, type Ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import type { DateRangeIndices } from '@/types';
import { rangeFromQuery, rangeToQuery, sameRange } from './range';

/**
 * Keeps the picked range in the address as `?from=2024-01&to=2026-12`. A link with a range opens on it; after that,
 * every change to the range rewrites the address in place (no new history entry), and the whole plan clears it.
 */
export default function useRangeAddress(
  dates: Ref<string[]>,
  range: Ref<DateRangeIndices>,
  setRange: (range: DateRangeIndices) => void,
) {
  const route = useRoute();
  const router = useRouter();

  function write() {
    const wanted = rangeToQuery(dates.value, range.value);
    const { from, to, ...rest } = route.query;
    if (from === wanted.from && to === wanted.to) return;
    router.replace({ query: { ...rest, ...wanted } });
  }

  onMounted(() => {
    const asked = rangeFromQuery(dates.value, route.query.from, route.query.to);
    if (asked && !sameRange(asked, range.value)) setRange(asked);
    else write();
  });

  watch(
    () => [range.value.startIndex, range.value.endIndex, dates.value.length],
    () => write(),
  );
}
