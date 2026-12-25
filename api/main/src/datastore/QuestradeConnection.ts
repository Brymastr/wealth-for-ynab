import Datastore from './Datastore';
import { QuestradeAccount, QuestradeTokens } from 'util/questrade';
import { decryptFor, encryptFor } from 'util/tokenCrypt';

const PROVIDER = 'questrade';

export interface QuestradeConnection {
  tokens: QuestradeTokens;
  accounts: QuestradeAccount[];
  connectedAt: number;
}

/**
 * A user's Questrade connection, one item per YNAB user in the Users table: HashKey is the user, RangeKey
 * `Questrade`. The tokens are encrypted with KMS (bound to the user) on top of the table's own encryption.
 */
export default class QuestradeConnectionDatastore extends Datastore {
  private readonly rangeKey = 'Questrade';

  public async get(userId: string): Promise<QuestradeConnection | null> {
    const item = await super.getItem({ HashKey: userId, RangeKey: this.rangeKey });
    if (typeof item?.QuestradeTokens !== 'string') return null;
    const tokens = JSON.parse(await decryptFor(userId, PROVIDER, item.QuestradeTokens)) as QuestradeTokens;
    return { tokens, accounts: (item.QuestradeAccounts as QuestradeAccount[]) ?? [], connectedAt: Number(item.ConnectedAt) };
  }

  public async put(userId: string, connection: QuestradeConnection) {
    await super.setItem({
      HashKey: userId,
      RangeKey: this.rangeKey,
      QuestradeTokens: await encryptFor(userId, PROVIDER, JSON.stringify(connection.tokens)),
      QuestradeAccounts: connection.accounts,
      ConnectedAt: connection.connectedAt,
      UpdatedAt: Date.now(),
    });
  }

  public async delete(userId: string) {
    await super.deleteItem({ HashKey: userId, RangeKey: this.rangeKey });
  }
}
