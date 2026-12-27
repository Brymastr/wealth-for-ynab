import Datastore from './Datastore';
import { PlannerSettings } from 'util/plannerSettings';

/**
 * A plan's retirement planner settings (ages, assumptions and what-if scenarios), one item per YNAB user and
 * plan in the Users table: HashKey is the user, RangeKey `PlannerSettings#<plan>`, like the stats settings.
 */
export default class PlannerSettingsDatastore extends Datastore {
  private rangeKey(budgetId: string) {
    return `PlannerSettings#${budgetId}`;
  }

  public async get(userId: string, budgetId: string): Promise<PlannerSettings | null> {
    const item = await super.getItem({ HashKey: userId, RangeKey: this.rangeKey(budgetId) });
    return (item?.Settings as PlannerSettings) ?? null;
  }

  public async put(userId: string, budgetId: string, settings: PlannerSettings): Promise<PlannerSettings> {
    const item = await super.setItem({
      HashKey: userId,
      RangeKey: this.rangeKey(budgetId),
      Settings: settings,
      UpdatedAt: Date.now(),
    });
    return item.Settings as PlannerSettings;
  }
}
