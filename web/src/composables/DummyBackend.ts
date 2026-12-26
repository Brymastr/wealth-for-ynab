import { useDummyDataApi, DummyDataApi, type SampleProfile } from '@/api/DummyDataApi';
import { newSeed } from '@/api/random';
import { createDateList, formatEndOfMonth, wait } from '@/services/helper';
import type { Budget, CashFlowData, RegisteredData, RoomSettings } from '@/types';
import type { IBackend } from './backend';
import BaseBackend from './BaseBackend';
import { BackendType, LoadingStatus } from './types';

interface SamplePlan {
  id: string;
  name: string;
  profile: SampleProfile;
  months: number;
  seed: number;
}

// Fixed seeds, so the sample plans show the same numbers every time they load (before and after screenshots
// line up). The Randomize button picks a new seed.
export const samplePlans: SamplePlan[] = [
  { id: 'sample-household', name: 'Sample Household Plan', profile: 'household', months: 60, seed: 20261224 },
  { id: 'sample-starter', name: 'Sample Starter Plan', profile: 'starter', months: 36, seed: 4417 },
  // Less than a year of history, for the date range presets that reach back further than the plan does
  { id: 'sample-new', name: 'Sample New Plan', profile: 'household', months: 8, seed: 805 },
];

export class DummyBackend extends BaseBackend implements IBackend {
  private client: DummyDataApi;
  // Budgets whose sample data has loaded once this visit; loading them again (Randomize) uses a new seed.
  private loaded = new Set<string>();
  constructor() {
    super(BackendType.dummy);
    this.client = useDummyDataApi();
  }

  public async loadBudgets(): Promise<void> {
    this.setLoadingBudgets();

    await wait(2000);

    const now = new Date();
    const lastMonth = formatEndOfMonth(now.toISOString());

    samplePlans.forEach(({ id, name, months }, i) => {
      // each plan begins as far back as its sample history goes
      const first = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() - months + 1, 15));
      this.createOrUpdateBudget({
        id,
        name,
        lastModified: new Date(Date.now() - 10000 - i).toISOString(),
        firstMonth: formatEndOfMonth(first.toISOString()),
        lastMonth,
      });
    });

    this.setLoadingBudgets(LoadingStatus.complete);
    this.setBudgetsUpdatedAt();
  }

  public clearState() {
    super.clearState();
    this.loaded.clear();
  }

  private planFor(budgetId: string) {
    return samplePlans.find(({ id }) => id === budgetId) ?? samplePlans[0];
  }

  /** The fixed seed the first time `key` loads this visit, a new one after that. */
  private seedFor(key: string, fixedSeed: number) {
    if (this.loaded.has(key)) return newSeed();
    this.loaded.add(key);
    return fixedSeed;
  }

  public async loadIncome(): Promise<void> {
    this.setLoadingIncome();

    await wait(1000);

    const budgetId = this.state.selectedBudgetId as string;
    this.setIncome(
      this.client.generateIncome(this.seedFor(`income:${budgetId}`, this.planFor(budgetId).seed)),
    );
    this.setLoadingIncome(LoadingStatus.complete);
    this.setIncomeUpdatedAt();
  }

  protected async fetchRegistered(budgetId: string, accountIds: string[]): Promise<RegisteredData> {
    await wait(800);
    const plan = this.planFor(budgetId);
    // the same seed for both asks in one load, so the accounts match
    const all = this.client.generateRegistered(plan.seed, plan.profile);
    const ids = accountIds.filter(id => all.accounts.some(account => account.id === id));
    return {
      accounts: all.accounts,
      accountIds: ids,
      transactions: all.transactions.filter(({ accountId }) => ids.includes(accountId)),
    };
  }

  protected async fetchCashFlow(budgetId: string): Promise<CashFlowData> {
    await wait(1000);
    const plan = this.planFor(budgetId);
    return this.client.generateCashFlow(
      this.seedFor(`cash-flow:${budgetId}`, plan.seed),
      plan.profile,
      plan.months,
    );
  }

  protected defaultRoomSettings(budgetId: string): RoomSettings {
    return this.client.sampleRoomSettings(this.planFor(budgetId).profile);
  }

  public async loadNetWorth(): Promise<void> {
    this.setLoadingNetWorth();

    await wait(2000);

    const budgetId = this.state.selectedBudgetId as string;

    const plan = this.planFor(budgetId);
    const monthlyNetWorth = this.client.generateNetWorth({
      seed: this.seedFor(`net-worth:${budgetId}`, plan.seed),
      months: plan.months,
      profile: plan.profile,
    });

    const budget = this.getBudgetById(budgetId) as Budget;
    const dateList = createDateList(monthlyNetWorth);
    this.setBudgetDateRange({ startIndex: 0, endIndex: dateList.length - 1 });

    const defaultStartDate = new Date(dateList[0]);
    const lastDayOfBudget = new Date(dateList[dateList.length - 1]);
    const today = new Date();
    const defaultEndDate = lastDayOfBudget.getTime() < today.getTime() ? lastDayOfBudget : today;

    const selectedStartDate = budget.selectedStartDate ?? formatEndOfMonth(defaultStartDate.toISOString());
    const selectedEndDate = budget.selectedEndDate ?? formatEndOfMonth(defaultEndDate.toISOString());
    const selectedStartIndex = budget.selectedStartIndex ?? 0;
    const selectedEndIndex = budget.selectedEndIndex ?? dateList.length - 1;

    const updatedBudget = Object.assign({}, budget, {
      monthlyNetWorth,
      selectedStartIndex,
      selectedEndIndex,
      selectedStartDate,
      selectedEndDate,
      dateList,
    });

    this.createOrUpdateBudget(updatedBudget);
    this.setLoadingNetWorth(LoadingStatus.complete);
    this.setNetWorthUpdatedAt();
  }
}

export const dummyBackend = new DummyBackend();
