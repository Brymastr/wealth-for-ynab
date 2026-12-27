import { onBeforeUnmount, ref, watch, type Ref } from 'vue';
import { lookAtLoad } from './look';

/**
 * A number that counts to each new value instead of jumping, for Horizon's figures. It eases out over 420ms, starting
 * from wherever it is, so a value that changes mid-count carries on smoothly. It jumps instead in the current look,
 * with reduced motion, or while `instant` is true (as when the figure follows the pointer across a chart).
 */
export const COUNT_MS = 420;

const reducedMotion = () =>
  typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;

export default function useCountTo(target: () => number, instant: () => boolean = () => false): Ref<number> {
  const shown = ref(target());
  let frame = 0;

  const stop = () => {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
  };

  watch(target, to => {
    stop();
    const from = shown.value;
    if (lookAtLoad !== 'horizon' || instant() || reducedMotion() || !Number.isFinite(from) || from === to) {
      shown.value = to;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const t = Math.min((now - start) / COUNT_MS, 1);
      const eased = 1 - Math.pow(1 - t, 3);
      shown.value = t === 1 ? to : from + (to - from) * eased;
      frame = t === 1 ? 0 : requestAnimationFrame(step);
    };
    frame = requestAnimationFrame(step);
  });

  onBeforeUnmount(stop);
  return shown;
}
