// @vitest-environment jsdom
import type { RegisteredData, RoomSettings } from '@/types';
import BaseBackend from '@/composables/BaseBackend';
import { BackendType } from '@/composables/types';

const data: RegisteredData = {
  accounts: [{ id: 'tfsa', name: 'TFSA', type: 'otherAsset', onBudget: false, closed: false, balance: 0 }],
  accountIds: ['tfsa'],
  transactions: [],
};

const onAccount: RoomSettings = {
  accountTypes: {},
  tfsa: { year: 2026, room: 7000 },
  rrsp: null,
  fhsa: null,
};

/** A backend whose account copy of the settings is kept in memory, to watch what gets loaded and saved. */
class FakeBackend extends BaseBackend {
  public account: RoomSettings | null = null;
  public stored: RoomSettings[] = [];
  public failSave = false;
  constructor() {
    super(BackendType.ynab);
    this.createOrUpdateBudget({
      id: 'plan',
      name: 'Plan',
      lastModified: '',
      firstMonth: '2026-01-01',
      lastMonth: '2026-12-01',
    });
    this.setSelectedBudget({ id: 'plan', name: 'Plan', lastModified: '', firstMonth: '', lastMonth: '' });
  }
  public seedBrowserCopy(settings: RoomSettings) {
    const budget = this.budgets.value[0];
    this.createOrUpdateBudget({ ...budget, roomSettings: settings });
  }
  async loadBudgets() {}
  async loadNetWorth() {}
  async loadIncome() {}
  protected async fetchRegistered(_budgetId: string, accountIds: string[]) {
    return { ...data, accountIds: accountIds.length > 0 ? accountIds : [] };
  }
  protected async fetchRoomSettings() {
    return this.account;
  }
  protected async storeRoomSettings(_budgetId: string, settings: RoomSettings) {
    if (this.failSave) throw new Error('offline');
    this.stored.push(settings);
    this.account = settings;
  }
}

describe('room settings on the account', () => {
  beforeEach(() => localStorage.clear());

  test("the account's copy wins over the browser's", async () => {
    const backend = new FakeBackend();
    backend.account = onAccount;
    backend.seedBrowserCopy({ ...onAccount, tfsa: { year: 2026, room: 1 } });
    await backend.loadRegistered();
    expect(backend.roomSettings.value).toStrictEqual(onAccount);
    expect(backend.stored).toStrictEqual([]);
  });

  test('a browser copy with nothing on the account is sent up', async () => {
    const backend = new FakeBackend();
    backend.seedBrowserCopy(onAccount);
    await backend.loadRegistered();
    expect(backend.stored).toStrictEqual([onAccount]);
  });

  test('saving goes to the browser and the account, and reports a failed account save', async () => {
    const backend = new FakeBackend();
    await backend.loadRegistered();
    expect(await backend.setRoomSettings(onAccount)).toBe(true);
    expect(backend.account).toStrictEqual(onAccount);

    backend.failSave = true;
    const changed = { ...onAccount, tfsa: { year: 2026, room: 5000 } };
    expect(await backend.setRoomSettings(changed)).toBe(false);
    expect(backend.roomSettings.value).toStrictEqual(changed);
  });
});
