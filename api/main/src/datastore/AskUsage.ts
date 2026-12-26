import { ConditionalCheckFailedException, DynamoDB, UpdateItemCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';

const TABLE_NAME = `Users-${process.env.Environment}`;

export type AskPeriod = 'day' | 'month';

/** How long a counter is kept, in seconds, after which DynamoDB's time to live removes it. */
const KEEP_SECONDS: Record<AskPeriod, number> = { day: 3 * 86400, month: 40 * 86400 };

/** The UTC day (YYYY-MM-DD) or month (YYYY-MM) a question counts toward. */
const periodKey = (period: AskPeriod, now: Date) => now.toISOString().substring(0, period === 'day' ? 10 : 7);

export interface AskLimits {
  day: number;
  month: number;
}

export type TakeResult = { ok: true; used: Record<AskPeriod, number> } | { ok: false; reached: AskPeriod };

/**
 * How many questions a user has asked today and this month (UTC), one item per user and period in the Users table:
 * HashKey is the user, RangeKey `AskUsage#YYYY-MM-DD` or `AskUsage#YYYY-MM`. Only the counts are kept, never the
 * questions or answers.
 */
export default class AskUsageDatastore {
  constructor(private client = new DynamoDB({})) {}

  private async add(userId: string, period: AskPeriod, now: Date, limit: number): Promise<number | null> {
    const expires = Math.floor(now.getTime() / 1000) + KEEP_SECONDS[period];
    try {
      const result = await this.client.send(
        new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: marshall({ HashKey: userId, RangeKey: `AskUsage#${periodKey(period, now)}` }),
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

  private async subtract(userId: string, period: AskPeriod, now: Date) {
    try {
      await this.client.send(
        new UpdateItemCommand({
          TableName: TABLE_NAME,
          Key: marshall({ HashKey: userId, RangeKey: `AskUsage#${periodKey(period, now)}` }),
          UpdateExpression: 'ADD AskCount :minusOne',
          ConditionExpression: 'AskCount > :zero',
          ExpressionAttributeValues: marshall({ ':minusOne': -1, ':zero': 0 }),
        }),
      );
    } catch {
      // Not worth failing the response over
    }
  }

  /**
   * Counts one more question against today and this month, unless the user already reached either limit.
   * Returns the counts including this question, or which limit was already reached (nothing is counted then).
   */
  public async take(userId: string, limits: AskLimits, now = new Date()): Promise<TakeResult> {
    const day = await this.add(userId, 'day', now, limits.day);
    if (day === null) return { ok: false, reached: 'day' };
    const month = await this.add(userId, 'month', now, limits.month);
    if (month === null) {
      await this.subtract(userId, 'day', now);
      return { ok: false, reached: 'month' };
    }
    return { ok: true, used: { day, month } };
  }

  /** Gives one question back, when the answer failed for a reason that isn't the user's. */
  public async giveBack(userId: string, now = new Date()) {
    await Promise.all([this.subtract(userId, 'day', now), this.subtract(userId, 'month', now)]);
  }
}
