import Datastore from './Datastore';
import { AcbData } from 'util/acb';

/**
 * A user's capital gains transactions (adjusted cost base), one item per YNAB user in the Users table:
 * HashKey is the user, RangeKey `Acb`. The table is encrypted with its own KMS key. Items have no UserId or
 * SessionToken, so they stay out of the table's indexes.
 */
export default class AcbDatastore extends Datastore {
  private readonly rangeKey = 'Acb';

  public async get(userId: string): Promise<AcbData | null> {
    const item = await super.getItem({ HashKey: userId, RangeKey: this.rangeKey });
    return (item?.Trades as AcbData) ?? null;
  }

  public async put(userId: string, data: AcbData): Promise<AcbData> {
    const item = await super.setItem({ HashKey: userId, RangeKey: this.rangeKey, Trades: data, UpdatedAt: Date.now() });
    return item.Trades as AcbData;
  }
}
