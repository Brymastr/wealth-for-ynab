import { lookAtLoad } from '@/composables/look';

// Chart colours, for charts on the app's dark background. The current look uses the landing page's blues and
// greens; the Horizon look (docs/design/redesign.md) draws the past in ivory and anything after today in coral.
const horizon = lookAtLoad === 'horizon';

export const BLUE = horizon ? '#ecebe6' : '#60a5fa'; // the main series: ivory, or blue-400
export const GREEN = horizon ? '#5cc48f' : '#34d399'; // emerald-400
export const RED = horizon ? '#f0716c' : '#fb7185'; // rose-400
export const GREY = horizon ? 'rgba(236, 233, 226, 0.3)' : 'rgba(148, 163, 184, 0.45)'; // slate-400, faded
export const TICK = horizon ? '#8a8883' : '#94a3b8'; // slate-400
export const GRID = horizon ? 'rgba(236, 233, 226, 0.07)' : 'rgba(148, 163, 184, 0.12)';

/** What really happened, on charts that also show a forecast. */
export const PAST = horizon ? '#ecebe6' : GREEN;
/** A forecast or projection: anything after today. */
export const FUTURE = horizon ? '#ff8f6b' : BLUE;
/** A forecast's likely (50%) and possible (90%) bands. */
export const FUTURE_INNER = horizon ? 'rgba(255, 143, 107, 0.28)' : 'rgba(96, 165, 250, 0.38)';
export const FUTURE_OUTER = horizon ? 'rgba(255, 143, 107, 0.11)' : 'rgba(96, 165, 250, 0.14)';

/** The main series' colour at an opacity, for the area under a line. */
export const mainFill = (alpha: number) =>
  horizon ? `rgba(236, 233, 226, ${(alpha * 0.45).toFixed(3)})` : `rgba(96, 165, 250, ${alpha})`;

export const TOOLTIP = horizon
  ? {
      backgroundColor: '#242427',
      borderColor: 'rgba(236, 233, 226, 0.14)',
      titleColor: '#ecebe6',
      bodyColor: '#a6a49e',
    }
  : {
      backgroundColor: 'rgba(15, 23, 42, 0.95)',
      borderColor: 'rgba(148, 163, 184, 0.25)',
      titleColor: '#e2e8f0',
      bodyColor: '#cbd5e1',
    };

/** The font charts draw their labels in; undefined keeps Chart.js's own. */
export const CHART_FONT = horizon ? "'Geist Variable', ui-sans-serif, system-ui, sans-serif" : undefined;
