import { BatchWriteItemCommand, DynamoDB, QueryCommand } from '@aws-sdk/client-dynamodb';
import { marshall, unmarshall } from '@aws-sdk/util-dynamodb';
import UserDataDatastore from './UserData';

/**
 * A stand-in for the Users table: items keyed by HashKey and RangeKey, queries a page of `pageSize` at a time, and
 * a batch delete that leaves the first `unprocessed` requests of a batch for later, the way DynamoDB can.
 */
function fakeTable({ pageSize = 1000, unprocessed = 0 } = {}) {
  const items = new Map<string, Set<string>>();
  const add = (user: string, ...ranges: string[]) => {
    const set = items.get(user) ?? new Set<string>();
    ranges.forEach(range => set.add(range));
    items.set(user, set);
  };
  let left = unprocessed;
  const batches: number[] = [];

  const send = async (command: unknown) => {
    if (command instanceof QueryCommand) {
      const user = unmarshall(command.input.ExpressionAttributeValues!)[':user'] as string;
      const all = [...(items.get(user) ?? [])].sort();
      const after = command.input.ExclusiveStartKey
        ? unmarshall(command.input.ExclusiveStartKey).RangeKey
        : null;
      const from = after === null ? 0 : all.indexOf(after) + 1;
      const page = all.slice(from, from + pageSize);
      const more = from + pageSize < all.length;
      return {
        Items: page.map(RangeKey => marshall({ RangeKey })),
        LastEvaluatedKey: more ? marshall({ HashKey: user, RangeKey: page[page.length - 1] }) : undefined,
      };
    }
    if (command instanceof BatchWriteItemCommand) {
      const [table] = Object.keys(command.input.RequestItems!);
      const requests = command.input.RequestItems![table];
      if (requests.length > 25) throw new Error('Too many items in one batch');
      batches.push(requests.length);
      const skipped = requests.slice(0, Math.min(left, requests.length));
      left -= skipped.length;
      for (const request of requests.slice(skipped.length)) {
        const { HashKey, RangeKey } = unmarshall(request.DeleteRequest!.Key!);
        items.get(HashKey)?.delete(RangeKey);
      }
      return { UnprocessedItems: skipped.length > 0 ? { [table]: skipped } : {} };
    }
    throw new Error('Unexpected command');
  };

  return { client: { send } as unknown as DynamoDB, items, add, batches };
}

const noPause = async (): Promise<void> => undefined;

describe('UserDataDatastore', () => {
  it("deletes every kind of item stored for the user and nobody else's", async () => {
    const table = fakeTable();
    table.add(
      'me',
      'Session',
      'YNAB',
      'Info',
      'RoomSettings#plan-1',
      'StatsSettings#plan-1',
      'PlannerSettings#plan-1',
      'Acb',
      'Questrade',
      'AskUsage#2026-12-27',
      'AskUsage#2026-12',
    );
    table.add('someone-else', 'Session', 'YNAB', 'Info');

    const deleted = await new UserDataDatastore(table.client, noPause).deleteAll('me');

    expect(deleted).toBe(10);
    expect(table.items.get('me')?.size).toBe(0);
    expect([...table.items.get('someone-else')!].sort()).toEqual(['Info', 'Session', 'YNAB']);
  });

  it('reads every page and deletes in batches of 25', async () => {
    const table = fakeTable({ pageSize: 10 });
    table.add(
      'me',
      ...Array.from({ length: 60 }, (_, i) => `RoomSettings#plan-${String(i).padStart(2, '0')}`),
    );

    const deleted = await new UserDataDatastore(table.client, noPause).deleteAll('me');

    expect(deleted).toBe(60);
    expect(table.items.get('me')?.size).toBe(0);
    expect(table.batches).toEqual([25, 25, 10]);
  });

  it('tries again for the items DynamoDB left unprocessed', async () => {
    const table = fakeTable({ unprocessed: 3 });
    table.add('me', 'Session', 'YNAB', 'Info', 'Acb');
    const pauses: number[] = [];

    await new UserDataDatastore(table.client, async ms => pauses.push(ms)).deleteAll('me');

    expect(table.items.get('me')?.size).toBe(0);
    expect(table.batches).toEqual([4, 3]);
    expect(pauses).toHaveLength(1);
  });

  it('fails rather than say it deleted what it could not', async () => {
    const table = fakeTable({ unprocessed: 1000 });
    table.add('me', 'Session', 'YNAB');

    await expect(new UserDataDatastore(table.client, noPause).deleteAll('me')).rejects.toThrow(
      "Couldn't delete 2 items",
    );
    expect(table.items.get('me')?.size).toBe(2);
  });

  it('does nothing for a user with nothing stored', async () => {
    const table = fakeTable();
    expect(await new UserDataDatastore(table.client, noPause).deleteAll('nobody')).toBe(0);
    expect(table.batches).toEqual([]);
  });
});
