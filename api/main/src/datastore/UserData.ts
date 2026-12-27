import { BatchWriteItemCommand, DynamoDB, QueryCommand, WriteRequest } from '@aws-sdk/client-dynamodb';
import { marshall } from '@aws-sdk/util-dynamodb';

const TABLE_NAME = `Users-${process.env.Environment}`;

/** DynamoDB takes at most 25 deletes in one BatchWriteItem. */
const BATCH_SIZE = 25;
const MAX_ATTEMPTS = 6;

const wait = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

/**
 * Everything the app keeps about one user, for deleting it on request. Every item the app writes about a user
 * sits under their HashKey in the Users table: the session, the YNAB tokens, sign-in dates, each plan's
 * contribution room and stats settings, capital gains trades, the Questrade connection, and any old Ask your
 * money question counters. Deleting every item under the HashKey removes them all, including record types added later.
 */
export default class UserDataDatastore {
  constructor(
    private client = new DynamoDB({}),
    private pause: (ms: number) => Promise<unknown> = wait,
  ) {}

  /** The RangeKey of every item stored for the user. */
  public async keys(userId: string): Promise<string[]> {
    const keys: string[] = [];
    let start: Record<string, any> | undefined;
    do {
      const page = await this.client.send(
        new QueryCommand({
          TableName: TABLE_NAME,
          KeyConditionExpression: 'HashKey = :user',
          ExpressionAttributeValues: marshall({ ':user': userId }),
          ProjectionExpression: 'RangeKey',
          ConsistentRead: true,
          ExclusiveStartKey: start,
        }),
      );
      for (const item of page.Items ?? []) if (item.RangeKey?.S) keys.push(item.RangeKey.S);
      start = page.LastEvaluatedKey;
    } while (start);
    return keys;
  }

  /** Deletes every item stored for the user and returns how many there were. */
  public async deleteAll(userId: string): Promise<number> {
    const keys = await this.keys(userId);
    for (let i = 0; i < keys.length; i += BATCH_SIZE) {
      let requests: WriteRequest[] = keys
        .slice(i, i + BATCH_SIZE)
        .map(RangeKey => ({ DeleteRequest: { Key: marshall({ HashKey: userId, RangeKey }) } }));
      for (let attempt = 1; requests.length > 0; attempt++) {
        if (attempt > MAX_ATTEMPTS)
          throw new Error(`Couldn't delete ${requests.length} items after ${MAX_ATTEMPTS} tries`);
        const result = await this.client.send(
          new BatchWriteItemCommand({ RequestItems: { [TABLE_NAME]: requests } }),
        );
        requests = result.UnprocessedItems?.[TABLE_NAME] ?? [];
        if (requests.length > 0) await this.pause(50 * 2 ** attempt);
      }
    }
    return keys.length;
  }
}
