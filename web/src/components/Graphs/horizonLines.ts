import type { Chart, ChartType, Plugin } from 'chart.js';

/**
 * Horizon's chart lines, drawn over the data: a faint crosshair at the month under the pointer, and a coral line at
 * today (the latest month), where the projection starts. Set `plugins.hzLines.today` to the today index to draw it.
 */
export interface HorizonLinesOptions {
  today?: number;
  todayLabel?: string;
}

declare module 'chart.js' {
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  interface PluginOptionsByType<TType extends ChartType> {
    hzLines?: HorizonLinesOptions;
  }
}

const CROSSHAIR = 'rgba(236, 233, 226, 0.22)';
const DAWN = '#ff8f6b';

function xAt(chart: Chart, index: number) {
  return chart.scales.x?.getPixelForValue(index);
}

export const horizonLines: Plugin = {
  id: 'hzLines',
  afterDatasetsDraw(chart, _args, options: HorizonLinesOptions) {
    const { ctx, chartArea } = chart;
    if (!chartArea) return;

    const line = (x: number, colour: string, dash: number[] = []) => {
      ctx.save();
      ctx.beginPath();
      ctx.setLineDash(dash);
      ctx.strokeStyle = colour;
      ctx.lineWidth = 1;
      ctx.moveTo(Math.round(x) + 0.5, chartArea.top);
      ctx.lineTo(Math.round(x) + 0.5, chartArea.bottom);
      ctx.stroke();
      ctx.restore();
    };

    if (options.today !== undefined) {
      const x = xAt(chart, options.today);
      if (x !== undefined && x >= chartArea.left && x <= chartArea.right) {
        line(x, 'rgba(255, 143, 107, 0.55)', [3, 3]);
        if (options.todayLabel) {
          ctx.save();
          ctx.fillStyle = DAWN;
          ctx.font = `500 11px 'Geist Mono Variable', ui-monospace, monospace`;
          ctx.textAlign = 'left';
          ctx.textBaseline = 'top';
          ctx.fillText(options.todayLabel, x + 6, chartArea.top);
          ctx.restore();
        }
      }
    }

    const active = chart.getActiveElements()[0];
    if (active) line(active.element.x, CROSSHAIR);
  },
};
