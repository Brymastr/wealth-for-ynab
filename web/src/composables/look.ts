import { computed, readonly, ref } from 'vue';

/**
 * Which look the app wears: today's ("current") or the Horizon redesign (docs/design/redesign.md).
 * The choice is kept in the browser under its own key, so it survives signing out, and a link with
 * ?ui=new (or ?ui=current) switches it, which is handy on a phone. It's read once, when this module loads,
 * before anything renders, and set on <html> as data-ui so the stylesheet and the chart colours follow it.
 */
export type Look = 'current' | 'horizon';

export const LOOK_KEY = 'wealthforynab-look';

export function lookFromQuery(search: string): Look | null {
  const value = new URLSearchParams(search).get('ui');
  if (value === 'new' || value === 'horizon') return 'horizon';
  if (value === 'current' || value === 'old') return 'current';
  return null;
}

function readSaved(): Look {
  try {
    return localStorage.getItem(LOOK_KEY) === 'horizon' ? 'horizon' : 'current';
  } catch {
    return 'current';
  }
}

function save(value: Look) {
  try {
    localStorage.setItem(LOOK_KEY, value);
  } catch {
    // private browsing can refuse storage; the look then lasts until the page reloads
  }
}

/** Reads the link and the saved choice, saves a choice from the link, and drops ?ui from the address. */
export function startLook(): Look {
  if (typeof window === 'undefined') return 'current';
  const fromLink = lookFromQuery(window.location.search);
  if (fromLink) {
    save(fromLink);
    const url = new URL(window.location.href);
    url.searchParams.delete('ui');
    window.history.replaceState(window.history.state, '', url.pathname + url.search + url.hash);
  }
  const value = fromLink ?? readSaved();
  document.documentElement.dataset.ui = value;
  return value;
}

/** The look this page load started with. Chart colours are read from it, so switching reloads the page. */
export const lookAtLoad: Look = startLook();

const look = ref<Look>(lookAtLoad);

function setLook(value: Look) {
  if (value === look.value) return;
  save(value);
  look.value = value;
  document.documentElement.dataset.ui = value;
  // charts take their colours when they're drawn, so a reload gives every page the new look at once
  window.location.reload();
}

export default function useLook() {
  return {
    look: readonly(look),
    isHorizon: computed(() => look.value === 'horizon'),
    setLook,
    toggleLook: () => setLook(look.value === 'horizon' ? 'current' : 'horizon'),
  };
}
