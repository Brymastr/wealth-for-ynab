import { formatEndOfMonth, getUnixTime, isAfter } from '@/services/helper';
import type {
  Budget,
  CashFlowData,
  CashFlowSettings,
  DateRangeIndices,
  RegisteredData,
  RoomSettings,
} from '@/types';
import { emptyRoomSettings, trackedAccountIds } from '@/services/room';
import { reactive, computed } from 'vue';
import type { BackendState } from './backend';
import useComposition from './base';
import { loadingReadyDelay } from './constants';
import { BackendType, LoadingStatus } from './types';

const { persist, getModule } = useComposition();

export default abstract class BaseBackend {
  public readonly name: BackendType;
  constructor(private readonly namespace: BackendType) {
    this.name = this.namespace;
  }

  private defaultState: BackendState = {
    budgets: [],
    selectedBudgetId: null,
    budgetsUpdatedAt: null,
    netWorthUpdatedAt: null,
    forecastUpdatedAt: null,
    incomeUpdatedAt: null,
    loadingStatus: LoadingStatus.ready,
    loadingBudgetsStatus: LoadingStatus.ready,
    loadingNetWorthStatus: LoadingStatus.ready,
    loadingForecastStatus: LoadingStatus.ready,
    loadingIncomeStatus: LoadingStatus.ready,
    loadingRegisteredStatus: LoadingStatus.ready,
    loadingCashFlowStatus: LoadingStatus.ready,
  };

  protected state = reactive<BackendState>(this.defaultState);

  // Cash flow transactions stay in memory for this visit only: they're two years of the user's spending, and
  // nothing on the forecast page needs them kept in the browser's storage.
  private cashFlowByBudget = reactive(new Map<string, CashFlowData>());

  private setState() {
    const {
      budgets,
      selectedBudgetId,
      budgetsUpdatedAt,
      netWorthUpdatedAt,
      forecastUpdatedAt,
      incomeUpdatedAt,
    } = this.state;
    persist(this.namespace, {
      budgets,
      selectedBudgetId,
      budgetsUpdatedAt,
      netWorthUpdatedAt,
      forecastUpdatedAt,
      incomeUpdatedAt,
    });
  }

  public clearState() {
    this.cashFlowByBudget.clear();
    this.state.selectedBudgetId = null;
    this.state.budgets.length = 0;
    this.setBudgetsUpdatedAt(null);
    this.setState();
  }

  public clearNetWorthData() {
    const budget = this.budget.value as Budget;
    budget.monthlyNetWorth = [];
    this.setState();
  }

  protected setLoadingBudgets(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingBudgetsStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingBudgets(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setLoadingForecast(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingForecastStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingForecast(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setLoadingNetWorth(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingNetWorthStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingNetWorth(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setLoadingIncome(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingIncomeStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingIncome(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setLoadingRegistered(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingRegisteredStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingRegistered(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setLoadingCashFlow(status: LoadingStatus = LoadingStatus.loading) {
    this.state.loadingCashFlowStatus = status;

    if (status === LoadingStatus.complete) {
      setTimeout(() => this.setLoadingCashFlow(LoadingStatus.ready), loadingReadyDelay);
    }
  }
  protected setIncomeUpdatedAt(date: number | null = getUnixTime()) {
    this.state.incomeUpdatedAt = date;
    this.setState();
  }
  protected setBudgetsUpdatedAt(date: number | null = getUnixTime()) {
    this.state.budgetsUpdatedAt = date;
    this.setState();
  }
  protected setNetWorthUpdatedAt(date: number | null = getUnixTime()) {
    this.state.netWorthUpdatedAt = date;
    this.setState();
  }
  protected setForecastUpdatedAt(date: number | null = getUnixTime()) {
    this.state.forecastUpdatedAt = date;
    this.setState();
  }
  public setSelectedBudget(budget: Budget) {
    this.state.selectedBudgetId = budget.id;
    this.setState();
  }

  protected getBudgetById(budgetId?: string): Budget | undefined {
    const id = budgetId ?? this.state.selectedBudgetId;
    return this.state.budgets.find(budget => budget.id === id);
  }

  public isThereASelectedBudget = computed(() => this.state.selectedBudgetId !== null);
  public budgets = computed(() => this.state.budgets);
  private budget = computed(() => this.getBudgetById());
  public selectedBudgetId = computed(() => this.state.selectedBudgetId);
  public selectedBudgetName = computed(() => this.budget.value?.name);
  public dateList = computed(() => this.budget.value?.dateList ?? []);
  public netWorth = computed(() => this.budget.value?.monthlyNetWorth);
  public forecast = computed(() => this.budget.value?.forecast);
  public income = computed(() => this.budget.value?.income);
  public selectedIncomeSourceIds = computed(() => this.budget.value?.selectedIncomeSourceIds);
  public registered = computed(() => this.budget.value?.registered);
  public roomSettings = computed(() => this.budget.value?.roomSettings);
  public cashFlow = computed(() => {
    const id = this.state.selectedBudgetId;
    return id === null ? undefined : this.cashFlowByBudget.get(id);
  });
  public cashFlowSettings = computed(() => this.budget.value?.cashFlowSettings);
  public selectedStartIndex = computed(() => this.budget.value?.selectedStartIndex ?? 0);
  public selectedEndIndex = computed(() => this.budget.value?.selectedEndIndex);
  public selectedStartDate = computed(() => this.dateList.value[this.selectedStartIndex.value]);
  public selectedEndDate = computed(() => this.dateList.value[this.selectedEndIndex.value as number]);
  public selectedForecastStartIndex = computed(() => this.budget.value?.selectedForecastStartIndex ?? 0);
  public selectedForecastEndIndex = computed(() => this.budget.value?.selectedForecastEndIndex);
  public sortedBudgets = computed(() =>
    this.budgets.value?.sort((a, b) => {
      const aDate = new Date(a.lastModified ?? '');
      const bDate = new Date(b.lastModified ?? '');
      return isAfter(aDate, bDate) ? -1 : 1;
    }),
  );
  public loadingBudgetsStatus = computed(() => this.state.loadingBudgetsStatus);
  public loadingNetWorthStatus = computed(() => this.state.loadingNetWorthStatus);
  public loadingForecastStatus = computed(() => this.state.loadingForecastStatus);
  public loadingIncomeStatus = computed(() => this.state.loadingIncomeStatus);
  public loadingRegisteredStatus = computed(() => this.state.loadingRegisteredStatus);
  public loadingCashFlowStatus = computed(() => this.state.loadingCashFlowStatus);

  protected createOrUpdateBudget(input: Budget) {
    const index = this.budgets.value.findIndex(({ id }) => id === input.id);
    if (index > -1) this.state.budgets.splice(index, 1);

    const budget = Object.assign({}, input);

    if (budget.monthlyNetWorth === undefined) budget.monthlyNetWorth = [];
    if (budget.forecast === undefined) budget.forecast = [];
    budget.firstMonth = formatEndOfMonth(budget.firstMonth);
    budget.lastMonth = formatEndOfMonth(budget.lastMonth);

    this.state.budgets.push(budget);
    this.setState();
  }

  /** Save the income deposits for the selected budget. */
  protected setIncome(income: Budget['income']) {
    const budget = this.budget.value as Budget;
    this.createOrUpdateBudget(Object.assign({}, budget, { income }));
  }

  /** Remember which payees count as recurring income for the selected budget. */
  public setSelectedIncomeSources(payeeIds: string[]) {
    const budget = this.budget.value as Budget;
    budget.selectedIncomeSourceIds = [...payeeIds];
    this.setState();
  }

  /** Accounts and, for the accounts named, their transactions. Each backend gets them its own way. */
  protected abstract fetchRegistered(budgetId: string, accountIds: string[]): Promise<RegisteredData>;

  /** Room settings for a budget that has none yet. The dummy backend fills in sample figures. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected defaultRoomSettings(budgetId: string): RoomSettings {
    return emptyRoomSettings();
  }

  /**
   * Room settings saved on the user's account, or null when there are none. Backends with no account (the
   * dummy one) keep them in the browser only.
   */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected async fetchRoomSettings(budgetId: string): Promise<RoomSettings | null> {
    return null;
  }

  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected async storeRoomSettings(budgetId: string, settings: RoomSettings): Promise<void> {}

  /**
   * Loads the accounts, then the transactions of every account treated as TFSA, RRSP or FHSA. When the
   * accounts are already known it asks for those transactions straight away, and asks again only if the list
   * of tracked accounts turns out different.
   */
  public async loadRegistered(): Promise<void> {
    this.setLoadingRegistered();

    try {
      const budgetId = this.state.selectedBudgetId as string;
      const known = this.getBudgetById(budgetId);
      // the account's copy wins; a browser copy with nothing on the account (saved before settings moved to
      // the account) is sent up so it isn't lost
      const saved = await this.fetchRoomSettings(budgetId);
      const settings = saved ?? known?.roomSettings ?? this.defaultRoomSettings(budgetId);
      if (saved === null && known?.roomSettings) await this.storeRoomSettings(budgetId, settings);

      const firstAsk = known?.registered ? trackedAccountIds(known.registered.accounts, settings) : [];
      let registered = await this.fetchRegistered(budgetId, firstAsk);
      const wanted = trackedAccountIds(registered.accounts, settings);
      if (wanted.some(id => !registered.accountIds.includes(id))) {
        registered = await this.fetchRegistered(budgetId, wanted);
      }

      const budget = this.getBudgetById(budgetId) as Budget;
      this.createOrUpdateBudget(Object.assign({}, budget, { registered, roomSettings: settings }));
      this.setLoadingRegistered(LoadingStatus.complete);
    } catch (e) {
      console.error(e);
      this.setLoadingRegistered(LoadingStatus.ready);
    }
  }

  /**
   * Save the account types and starting figures for the selected budget: in the browser straight away, then on
   * the user's account. Resolves false when the account copy couldn't be saved.
   */
  public async setRoomSettings(settings: RoomSettings) {
    const budget = this.budget.value as Budget;
    const copy: RoomSettings = JSON.parse(JSON.stringify(settings));
    this.createOrUpdateBudget(Object.assign({}, budget, { roomSettings: copy }));
    try {
      await this.storeRoomSettings(budget.id, copy);
      return true;
    } catch (e) {
      console.warn('Could not save room settings to the account', e);
      return false;
    }
  }

  /** The last two years of cash movements in the on-budget accounts, and today's cash balance. */
  // eslint-disable-next-line @typescript-eslint/no-unused-vars
  protected fetchCashFlow(budgetId: string): Promise<CashFlowData> {
    return Promise.reject(new Error('Cash flow is not available here'));
  }

  public async loadCashFlow(): Promise<void> {
    this.setLoadingCashFlow();
    try {
      const budgetId = this.state.selectedBudgetId as string;
      const data = await this.fetchCashFlow(budgetId);
      this.cashFlowByBudget.set(budgetId, data);
      this.setLoadingCashFlow(LoadingStatus.complete);
    } catch (e) {
      console.error(e);
      this.setLoadingCashFlow(LoadingStatus.ready);
    }
  }

  /** Remember the horizon and the one-offs picked on the forecast page for the selected budget. */
  public setCashFlowSettings(settings: CashFlowSettings) {
    const budget = this.budget.value as Budget;
    budget.cashFlowSettings = {
      horizon: settings.horizon,
      includedOneOffIds: [...settings.includedOneOffIds],
    };
    this.setState();
  }

  public setBudgetDateRange(dateRange: DateRangeIndices) {
    const budget = this.budget.value as Budget;
    budget.selectedStartIndex = dateRange.startIndex;
    budget.selectedEndIndex = dateRange.endIndex;
    this.setState();
  }

  public setForecastDateRange(dateRange: DateRangeIndices) {
    const budget = this.budget.value as Budget;
    budget.selectedForecastStartIndex = dateRange.startIndex;
    budget.selectedForecastEndIndex = dateRange.endIndex;
  }

  public reset() {
    const x = getModule<BackendState | undefined>(this.namespace);
    if (x === undefined) return;
    if (x.budgets !== undefined) this.state.budgets = x.budgets;
    if (x.selectedBudgetId !== undefined) this.state.selectedBudgetId = x.selectedBudgetId;
    if (x.budgetsUpdatedAt !== undefined) this.state.budgetsUpdatedAt = x.budgetsUpdatedAt;
    if (x.netWorthUpdatedAt !== undefined) this.state.netWorthUpdatedAt = x.netWorthUpdatedAt;
    if (x.forecastUpdatedAt !== undefined) this.state.forecastUpdatedAt = x.forecastUpdatedAt;
    if (x.incomeUpdatedAt !== undefined) this.state.incomeUpdatedAt = x.incomeUpdatedAt;
  }
}
