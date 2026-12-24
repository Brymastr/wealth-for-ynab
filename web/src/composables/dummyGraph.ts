import type {
  ChartOptions,
  ChartData,
  ChartDataset,
  TooltipItem,
  ChartTypeRegistry,
  ScriptableContext,
} from 'chart.js';
import { format, parseISO } from 'date-fns';
import { formatCurrency } from '@/services/helper';
import type { WorthDate } from '@/types';

// Colours for the landing page's sample chart, which sits on a dark background
const LINE = '#60a5fa'; // blue-400
const TICK = '#94a3b8'; // slate-400
const GRID = 'rgba(148, 163, 184, 0.12)';

function prefersReducedMotion() {
  return typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
}

export function getOptions(onClick?: () => void) {
  const options: ChartOptions = {
    layout: {
      padding: { top: 28, right: 4, bottom: 0, left: 4 },
    },
    animation: prefersReducedMotion()
      ? false
      : {
          easing: 'easeInOutQuad',
          duration: 500,
        },
    responsive: true,
    maintainAspectRatio: false,
    events: ['mousemove', 'mouseout', 'click', 'touchstart', 'touchmove'],
    hover: {
      mode: 'index',
      intersect: false,
    },
    elements: {
      point: {
        pointStyle: 'circle',
        radius: 0,
        hoverRadius: 5,
        hoverBorderWidth: 2,
        borderColor: '#0b1220',
        backgroundColor: LINE,
      },
      line: {
        borderWidth: 2.5,
        borderColor: LINE,
      },
    },
    scales: {
      y: {
        beginAtZero: false,
        position: 'right',
        ticks: {
          display: true,
          mirror: true,
          labelOffset: -9,
          padding: 0,
          maxTicksLimit: 5,
          z: 100,
          color: TICK,
          font: { size: 11 },
          callback: tickValue => formatCurrency(tickValue),
        },
        border: {
          display: false,
        },
        grid: {
          display: true,
          color: GRID,
          lineWidth: 1,
          drawTicks: false,
        },
      },
      x: {
        ticks: {
          display: true,
          maxTicksLimit: 5,
          maxRotation: 0,
          color: TICK,
          font: { size: 11 },
        },
        border: {
          display: false,
        },
        grid: {
          display: false,
        },
      },
    },
    onClick,
    interaction: {
      mode: 'index',
      intersect: false,
    },
    plugins: {
      title: {
        display: false,
      },
      legend: {
        display: false,
      },
      tooltip: {
        enabled: true,
        intersect: false,
        mode: 'index',
        displayColors: false,
        caretPadding: 8,
        padding: 10,
        cornerRadius: 8,
        backgroundColor: 'rgba(15, 23, 42, 0.95)',
        borderColor: 'rgba(148, 163, 184, 0.25)',
        borderWidth: 1,
        titleColor: '#e2e8f0',
        bodyColor: '#cbd5e1',
        callbacks: {
          label(tooltipItem: TooltipItem<keyof ChartTypeRegistry>): string | string[] {
            const { dataIndex, dataset } = tooltipItem;
            const list = dataset.data as number[];
            const current = list[dataIndex];
            const change = dataIndex > 0 ? formatCurrency(current - list[dataIndex - 1]) : '-';
            return [`Net worth: ${formatCurrency(current)}`, `Change: ${change}`];
          },
        },
      },
    },
  };

  return options;
}

// Fades the area under the line from the line's colour to nothing
function areaFill(context: ScriptableContext<'line'>) {
  const { ctx, chartArea } = context.chart;
  if (!chartArea) return 'rgba(96, 165, 250, 0.15)';
  const gradient = ctx.createLinearGradient(0, chartArea.top, 0, chartArea.bottom);
  gradient.addColorStop(0, 'rgba(96, 165, 250, 0.35)');
  gradient.addColorStop(1, 'rgba(96, 165, 250, 0)');
  return gradient;
}

export function getChartData(values: WorthDate[]) {
  const data = values.map(({ worth }) => worth);
  const labels = values.map(({ date }) => format(parseISO(date), 'MMM yyyy'));
  const datasets: ChartDataset<'line'>[] = [
    {
      label: 'Monthly Net Worth',
      data,
      backgroundColor: areaFill,
      fill: 'start',
      tension: 0.4,
    },
  ];

  const chartData = { labels, datasets } as ChartData;

  return chartData;
}

export interface SampleStats {
  current: number;
  change: number;
  months: number;
  best: number;
  worst: number;
  positiveMonths: number;
  averageChange: number;
}

/** The headline numbers shown with the sample chart, worked out from the same made-up series. */
export function getSampleStats(values: WorthDate[]): SampleStats {
  const worths = values.map(({ worth }) => worth);
  const changes = worths.slice(1).map((worth, i) => worth - worths[i]);
  const first = worths[0] ?? 0;
  const current = worths[worths.length - 1] ?? 0;

  return {
    current,
    change: current - first,
    months: worths.length,
    best: changes.length ? Math.max(...changes) : 0,
    worst: changes.length ? Math.min(...changes) : 0,
    positiveMonths: changes.filter(change => change > 0).length,
    averageChange: changes.length ? (current - first) / changes.length : 0,
  };
}
