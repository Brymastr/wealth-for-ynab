import Datastore from './Datastore';
import { StatsSettings } from 'util/statsSettings';

/**
 * A plan's stats page settings (account groups and debt terms), one item per YNAB user and plan in the Users
 * table: HashKey is the user, RangeKey `StatsSettings#<plan>`, like the contribution room settings.
 */
export default class StatsSettingsDatastore extends Datastore {
  private rangeKey(budgetId: string) {
    return `StatsSettings#${budgetId}`;
  }

  public async get(userId: string, budgetId: string): Promise<StatsSettings | null> {
    const item = await super.getItem({ HashKey: userId, RangeKey: this.rangeKey(budgetId) });
    return (item?.Settings as StatsSettings) ?? null;
  }

  public async put(userId: string, budgetId: string, settings: StatsSettings): Promise<StatsSettings> {
    const item = await super.setItem({
      HashKey: userId,
      RangeKey: this.rangeKey(budgetId),
      Settings: settings,
      UpdatedAt: Date.now(),
    });
    return item.Settings as StatsSettings;
  }
}
