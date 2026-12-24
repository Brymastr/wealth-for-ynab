import { computed, watch } from 'vue';
import useBackend from './backend';
import useSession from './session';
import useSettings from './settings';

/**
 * Mock data mode: the app running on made-up sample plans, with no YNAB login, so fixes can be checked and
 * screenshotted without anyone's real numbers. Only builds with VITE_APP_MOCK_DATA=true have it (the local dev
 * server and the dev site); production builds leave the /mock page out, so real users can't land in it.
 */
export const mockDataAvailable = import.meta.env.VITE_APP_MOCK_DATA === 'true';

// A made-up session token. The app only checks sessions locally before opening /app, and the dummy backend
// never sends it anywhere.
export const MOCK_SESSION_TOKEN = 'mock-session';
const MOCK_SESSION_LENGTH = 24 * 60 * 60 * 1000;

export default function useMock() {
  const session = useSession();
  const backend = useBackend();
  const settings = useSettings();

  const isMockSession = computed(() => session.getToken.value === MOCK_SESSION_TOKEN);

  /** Signs out of anything else, makes a mock session and opens the first sample plan. */
  async function startMockSession() {
    if (!mockDataAvailable) throw new Error('Mock data is not available in this build');

    session.clearState();
    backend.clearState();
    session.setToken(MOCK_SESSION_TOKEN);
    session.setExpiration(Date.now() + MOCK_SESSION_LENGTH);
    settings.setDummy(true);

    const dummy = backend.activeBackend.value;
    await new Promise<void>(resolve => {
      const stop = watch(
        () => dummy.budgets.value.length,
        length => {
          if (length === 0) return;
          stop();
          resolve();
        },
        { immediate: true },
      );
    });

    const [first] = dummy.sortedBudgets.value ?? [];
    if (first !== undefined) backend.budgetSelected(first);
  }

  return { mockDataAvailable, isMockSession, startMockSession };
}
