import { GREEN, RED } from '@/colors';

/** One colour per scenario, in the order they're listed, for the chart and the comparison table. */
export const SCENARIO_COLORS = [GREEN, '#fbbf24', '#c084fc', RED, '#22d3ee'];

export const scenarioColor = (index: number) => SCENARIO_COLORS[index % SCENARIO_COLORS.length];
