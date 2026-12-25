import { computed, ref } from 'vue';
import useBackend from '@/composables/backend';
import { LoadingStatus } from './types';
import {
  ROOM_TYPES,
  accountRoomTypes,
  classifyMovements,
  emptyRoomSettings,
  fhsaSummary,
  rrspSummary,
  tfsaSummary,
  trackedAccountIds,
} from '@/services/room';
import type { RegisteredAccount, RoomSettings, RoomSummary, RoomType } from '@/types';

// Shared by every component on the page: true when the last change couldn't be saved to the account.
const saveFailed = ref(false);

export default function useRoom() {
  const { activeBackend } = useBackend();

  const registered = computed(() => activeBackend.value.registered.value);
  const settings = computed<RoomSettings>(
    () => activeBackend.value.roomSettings.value ?? emptyRoomSettings(),
  );
  const loaded = computed(() => registered.value !== undefined);
  const loading = computed(() => activeBackend.value.loadingRegisteredStatus.value === LoadingStatus.loading);

  const accounts = computed(() => registered.value?.accounts ?? []);
  const types = computed(() => accountRoomTypes(accounts.value, settings.value));

  /** The open accounts, plus closed ones still treated as registered (their history still counts). */
  const listedAccounts = computed(() =>
    accounts.value.filter(account => !account.closed || types.value[account.id] !== 'none'),
  );

  const accountsByType = computed(() => {
    const byType: Record<RoomType, RegisteredAccount[]> = { tfsa: [], rrsp: [], fhsa: [] };
    for (const account of accounts.value) {
      const type = types.value[account.id];
      if (type !== 'none' && type !== undefined) byType[type].push(account);
    }
    return byType;
  });

  const movements = computed(() =>
    registered.value ? classifyMovements(registered.value, settings.value) : [],
  );

  const summaries = computed<Record<RoomType, RoomSummary | null>>(() => {
    const { tfsa, rrsp, fhsa } = settings.value;
    return {
      tfsa: tfsa ? tfsaSummary(movements.value, tfsa) : null,
      rrsp: rrsp ? rrspSummary(movements.value, rrsp) : null,
      fhsa: fhsa ? fhsaSummary(movements.value, fhsa) : null,
    };
  });

  /** The types with an account or a starting figure, in TFSA, RRSP, FHSA order. */
  const shownTypes = computed(() =>
    ROOM_TYPES.filter(type => accountsByType.value[type].length > 0 || settings.value[type] !== null),
  );

  function loadData() {
    return activeBackend.value.loadRegistered();
  }

  async function save(changes: Partial<RoomSettings>) {
    const saved = await activeBackend.value.setRoomSettings({ ...settings.value, ...changes });
    saveFailed.value = !saved;
  }

  /** Picks an account's type, and loads its transactions if they weren't loaded yet. */
  function setAccountType(accountId: string, type: RoomType | 'none') {
    save({ accountTypes: { ...settings.value.accountTypes, [accountId]: type } });
    const loadedIds = registered.value?.accountIds ?? [];
    const wanted = trackedAccountIds(accounts.value, settings.value);
    if (wanted.some(id => !loadedIds.includes(id))) loadData();
  }

  return {
    registered,
    settings,
    loaded,
    loading,
    accounts,
    listedAccounts,
    types,
    accountsByType,
    movements,
    summaries,
    shownTypes,
    saveFailed,
    loadData,
    save,
    setAccountType,
  };
}
