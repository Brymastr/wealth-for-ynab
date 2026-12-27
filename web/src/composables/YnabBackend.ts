import { YnabDataApi, useYnabDataApi } from '@/api/YnabDataApi';
import { carryDateRange, createDateList } from '@/services/helper';
import type { Budget, RoomSettings } from '@/types';
import type { IBackend } from './backend';
import BaseBackend from './BaseBackend';
import useSession from './session';
import { BackendType, LoadingStatus } from './types';

export class YnabBackend extends BaseBackend implements IBackend {
  private client: YnabDataApi;
  constructor() {
    super(BackendType.ynab);
    const { getToken } = useSession();
    this.client = useYnabDataApi(getToken.value as string);
  }

  public async loadBudgets(): Promise<void> {
    this.setLoadingBudgets();
    const budgets = await this.client.getBudgets();

    for (const budget of budgets) {
      const stateBudget = this.getBudgetById(budget.id);
      const updatedBudget = Object.assign({}, stateBudget, budget);
      this.createOrUpdateBudget(updatedBudget);
    }

    this.setLoadingBudgets(LoadingStatus.complete);
    this.setBudgetsUpdatedAt();
  }

  public async loadIncome(): Promise<void> {
    this.setLoadingIncome();

    try {
      const budgetId = this.state.selectedBudgetId as string;
      const income = await this.client.getIncome(budgetId);
      this.setIncome(income);
      this.setLoadingIncome(LoadingStatus.complete);
      this.setIncomeUpdatedAt();
    } catch (e) {
      console.error(e);
      this.setLoadingIncome(LoadingStatus.ready);
    }
  }

  protected fetchRegistered(budgetId: string, accountIds: string[]) {
    return this.client.getRegistered(budgetId, accountIds);
  }

  protected fetchCashFlow(budgetId: string) {
    return this.client.getCashFlow(budgetId);
  }

  protected fetchRoomSettings(budgetId: string) {
    return this.client.getRoomSettings(budgetId);
  }

  protected async storeRoomSettings(budgetId: string, settings: RoomSettings) {
    await this.client.putRoomSettings(budgetId, settings);
  }

  public async loadNetWorth(): Promise<void> {
    this.setLoadingNetWorth();

    const budgetId = this.state.selectedBudgetId as string;

    const monthlyNetWorth = await this.client.getMonthlyNetWorth(budgetId);

    const budget = this.getBudgetById(budgetId) as Budget;
    const dateList = createDateList(monthlyNetWorth);
    const { startIndex: selectedStartIndex, endIndex: selectedEndIndex } = carryDateRange(
      dateList,
      budget.dateList,
      budget.selectedStartIndex,
      budget.selectedEndIndex,
    );
    const selectedStartDate = dateList[selectedStartIndex];
    const selectedEndDate = dateList[selectedEndIndex];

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
