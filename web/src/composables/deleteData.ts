import { computed, ref } from 'vue';
import useBackend from './backend';
import useComposition from './base';
import useSession from './session';
import useSettings from './settings';
import { forgetAcb } from './acb';
import { MOCK_SESSION_TOKEN } from './mock';
import { BackendType } from './types';
import { useYnabDataApi } from '@/api/YnabDataApi';

export type DeleteStatus = 'ready' | 'deleting' | 'deleted' | 'failed' | 'signed-out';

const status = ref<DeleteStatus>('ready');

/**
 * Deleting the user's data on request (YNAB's OAuth app rules ask for it). The API deletes everything stored
 * under the user's account, their session and YNAB tokens included; then this browser forgets its copies (the
 * cached plans and settings, and capital gains trades) and signs out. The look (current or Horizon) is kept,
 * since it says nothing about the user.
 *
 * Sample data (the dummy backend, or a /mock session) was never sent anywhere, so it is only cleared here.
 */
export default function useDeleteData() {
  const session = useSession();
  const backend = useBackend();
  const settings = useSettings();
  const { forget } = useComposition();

  /** Whether there's a real YNAB sign-in behind this session, so the server holds data about the user. */
  const hasAccount = computed(
    () =>
      session.getToken.value !== null &&
      session.getToken.value !== MOCK_SESSION_TOKEN &&
      (backend.state.active === BackendType.ynab || backend.state.previous === BackendType.ynab),
  );

  function forgetBrowserCopies() {
    session.clearState();
    backend.clearState();
    settings.setDummy(false);
    forgetAcb();
    forget();
  }

  async function deleteMyData() {
    if (status.value === 'deleting') return;
    status.value = 'deleting';
    try {
      if (hasAccount.value) await useYnabDataApi(session.getToken.value as string).deleteUserData();
    } catch (error) {
      // An expired session can't delete anything; the user signs in again and retries.
      const code = (error as { response?: { status?: number } })?.response?.status;
      status.value = code === 401 ? 'signed-out' : 'failed';
      return;
    }
    forgetBrowserCopies();
    status.value = 'deleted';
  }

  function resetStatus() {
    status.value = 'ready';
  }

  return { status: computed(() => status.value), hasAccount, deleteMyData, resetStatus };
}
