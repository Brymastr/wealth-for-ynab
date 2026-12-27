import type { Component } from 'vue';
import NetWorthIcon from '~icons/ri/line-chart-line';
import IncomeIcon from '~icons/ri/money-dollar-circle-line';
import ForecastIcon from '~icons/ri/funds-line';
import GainsIcon from '~icons/ri/receipt-line';
import RoomIcon from '~icons/ri/stack-line';
import StatsIcon from '~icons/ri/bar-chart-2-line';
import AskIcon from '~icons/ri/chat-3-line';

/** A page of the app, by its route name. */
export interface PageLink {
  name: string;
  label: string;
  icon: Component;
}

export const netWorth: PageLink = { name: 'Net Worth', label: 'Net worth', icon: NetWorthIcon };
export const income: PageLink = { name: 'Income', label: 'Income', icon: IncomeIcon };
export const forecast: PageLink = { name: 'Forecast', label: 'Forecast', icon: ForecastIcon };
export const gains: PageLink = { name: 'Capital Gains', label: 'Capital gains', icon: GainsIcon };
export const room: PageLink = { name: 'Contribution Room', label: 'Contribution room', icon: RoomIcon };
export const stats: PageLink = { name: 'Stats', label: 'Stats', icon: StatsIcon };
export const ask: PageLink = { name: 'Ask', label: 'Ask', icon: AskIcon };

/** The desktop rail's groups, from docs/design/redesign.md. */
export const railGroups: { title: string; links: PageLink[] }[] = [
  { title: 'Overview', links: [netWorth, income, forecast] },
  { title: 'Investing', links: [gains, room] },
  { title: 'Insights', links: [stats, ask] },
];

/** The phone's bottom tabs; the rest of the pages are in the More sheet. */
export const phoneTabs: PageLink[] = [netWorth, income, forecast, ask];
export const phoneMore: PageLink[] = [gains, room, stats];
