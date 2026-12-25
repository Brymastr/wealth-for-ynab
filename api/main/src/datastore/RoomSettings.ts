import Datastore from './Datastore';
import { RoomSettings } from 'util/roomSettings';

/**
 * A plan's contribution room settings (which accounts are TFSA, RRSP or FHSA, and the starting figures from
 * CRA), one item per YNAB user and plan in the Users table: HashKey is the user, RangeKey `RoomSettings#<plan>`.
 * Items have no UserId or SessionToken, so they stay out of the table's indexes.
 */
export default class RoomSettingsDatastore extends Datastore {
  private rangeKey(budgetId: string) {
    return `RoomSettings#${budgetId}`;
  }

  public async get(userId: string, budgetId: string): Promise<RoomSettings | null> {
    const item = await super.getItem({ HashKey: userId, RangeKey: this.rangeKey(budgetId) });
    return (item?.Settings as RoomSettings) ?? null;
  }

  public async put(userId: string, budgetId: string, settings: RoomSettings): Promise<RoomSettings> {
    const item = await super.setItem({
      HashKey: userId,
      RangeKey: this.rangeKey(budgetId),
      Settings: settings,
      UpdatedAt: Date.now(),
    });
    return item.Settings as RoomSettings;
  }
}
