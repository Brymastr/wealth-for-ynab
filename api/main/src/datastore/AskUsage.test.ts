import { ConditionalCheckFailedException, DynamoDB } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import AskUsageDatastore from './AskUsage';

/** A stand-in for DynamoDB that keeps AskCount per key and honours the two conditions AskUsage uses. */
function fakeDynamo() {
  const counts = new Map<string, number>();
  const send = async (command: { input: Record<string, any> }) => {
    const input = command.input;
    const key = unmarshall(input.Key).RangeKey as string;
    const values = unmarshall(input.ExpressionAttributeValues);
    const count = counts.get(key);
    if (':limit' in values) {
      if (count !== undefined && count >= values[':limit'])
        throw new ConditionalCheckFailedException({ message: 'limit', $metadata: {} });
      counts.set(key, (count ?? 0) + 1);
      return { Attributes: marshall({ AskCount: counts.get(key) }) };
    }
    if (!count) throw new ConditionalCheckFailedException({ message: 'zero', $metadata: {} });
    counts.set(key, count - 1);
    return {};
  };
  return { client: { send } as unknown as DynamoDB, counts };
}

const now = new Date('2026-12-26T08:00:00Z');

describe('AskUsageDatastore', () => {
  it('counts against the day and the month', async () => {
    const { client, counts } = fakeDynamo();
    const usage = new AskUsageDatastore(client);
    expect(await usage.take('u', { day: 10, month: 100 }, now)).toEqual({
      ok: true,
      used: { day: 1, month: 1 },
    });
    expect(counts.get('AskUsage#2026-12-26')).toBe(1);
    expect(counts.get('AskUsage#2026-12')).toBe(1);
  });

  it('stops at the daily limit without counting the month', async () => {
    const { client, counts } = fakeDynamo();
    const usage = new AskUsageDatastore(client);
    await usage.take('u', { day: 1, month: 100 }, now);
    expect(await usage.take('u', { day: 1, month: 100 }, now)).toEqual({ ok: false, reached: 'day' });
    expect(counts.get('AskUsage#2026-12')).toBe(1);
  });

  it('stops at the monthly limit and gives the day back', async () => {
    const { client, counts } = fakeDynamo();
    const usage = new AskUsageDatastore(client);
    await usage.take('u', { day: 10, month: 1 }, now);
    expect(await usage.take('u', { day: 10, month: 1 }, now)).toEqual({ ok: false, reached: 'month' });
    expect(counts.get('AskUsage#2026-12-26')).toBe(1);
  });

  it('gives a failed question back to both', async () => {
    const { client, counts } = fakeDynamo();
    const usage = new AskUsageDatastore(client);
    await usage.take('u', { day: 10, month: 100 }, now);
    await usage.giveBack('u', now);
    expect(counts.get('AskUsage#2026-12-26')).toBe(0);
    expect(counts.get('AskUsage#2026-12')).toBe(0);
  });
});
