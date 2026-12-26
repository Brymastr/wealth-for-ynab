import { ConditionalCheckFailedException, DynamoDB, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';

const TABLE_NAME = `Users-${process.env.Environment}`;

/** How long a day's counter is kept, in seconds, after which DynamoDB's time to live removes it. */
const KEEP_SECONDS = 3 * 86400;

/**
 * How many questions a user has asked today (UTC), one item per user and day in the Users table: HashKey is the
 * user, RangeKey `AskUsage#YYYY-MM-DD`. Only the count is kept, never the questions or answers.
 */
export default class AskUsageDatastore {
  constructor(private client = new DynamoDB({})) {}

  private rangeKey(day: string) {
    return `AskUsage#${day}`;
  }

  /**
   * Counts one more question, unless the user already reached `limit` today.
   * Returns how many they've asked today including this one, or null when the limit was already reached.
   */
  public async take(userId: string, limit: number, now = new Date()): Promise<number | null> {
    const day = now.toISOString().substring(0, 10);
    const expires = Math.floor(now.getTime() / 1000) + KEEP_SECONDS;
    try {
      const result = await this.client.send(
        new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: marshall({ HashKey: userId, RangeKey: this.rangeKey(day) }),
          UpdateExpression: 'ADD AskCount :one SET TtlExpiresAt = :expires',
          ConditionExpression: 'attribute_not_exists(AskCount) OR AskCount < :limit',
          ExpressionAttributeValues: marshall({ ':one': 1, ':limit': limit, ':expires': expires }),
          ReturnValues: 'ALL_NEW',
        }),
      );
      return Number(unmarshall(result.Attributes ?? {}).AskCount ?? 1);
    } catch (error) {
      if (error instanceof ConditionalCheckFailedException) return null;
      throw error;
    }
  }

  /** Gives one question back, when the answer failed for a reason that isn't the user's. */
  public async giveBack(userId: string, now = new Date()) {
    const day = now.toISOString().substring(0, 10);
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: marshall({ HashKey: userId, RangeKey: this.rangeKey(day) }),
          UpdateExpression: 'ADD AskCount :minusOne',
          ConditionExpression: 'AskCount > :zero',
          ExpressionAttributeValues: marshall({ ':minusOne': -1, ':zero': 0 }),
        }),
      );
    } catch {
      // Not worth failing the response over
    }
  }
}
