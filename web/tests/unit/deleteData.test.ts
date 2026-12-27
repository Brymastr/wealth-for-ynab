// @vitest-environment jsdom
import { nextTick } from 'vue';

const deleteUserData = vi.fn();
vi.mock('@/api/YnabDataApi', () => ({
  useYnabDataApi: () => ({ deleteUserData, getBudgets: vi.fn().mockResolvedValue([]) }),
}));

const LOOK = 'wealthforynab:look';

async function setUp(token: string, backendType: 'ynab' | 'dummy') {
  vi.resetModules();
  localStorage.clear();
  localStorage.setItem(LOOK, 'horizon');
  localStorage.setItem('wealth-acb:ynab', JSON.stringify({ transactions: [{ id: 't1' }], names: {} }));
  localStorage.setItem('unrelated', 'kept');

  const { default: useSession } = await import('@/composables/session');
  const { default: useBackend } = await import('@/composables/backend');
  const { default: useDeleteData } = await import('@/composables/deleteData');
  const { BackendType } = await import('@/composables/types');

  const session = useSession();
  session.setToken(token);
  session.setExpiration(Date.now() + 60_000);
  useBackend().setActiveBackend(backendType === 'ynab' ? BackendType.ynab : BackendType.dummy);
  await nextTick();

  return { session, deleteData: useDeleteData() };
}

describe('deleting my data', () => {
  beforeEach(() => {
    deleteUserData.mockReset();
  });

  test('deletes it on the server, then forgets every copy in this browser and signs out', async () => {
    deleteUserData.mockResolvedValue(undefined);
    const { session, deleteData } = await setUp('real-session', 'ynab');
    expect(deleteData.hasAccount.value).toBe(true);
    expect(localStorage.getItem('wealthforynab')).not.toBeNull();

    await deleteData.deleteMyData();

    expect(deleteUserData).toHaveBeenCalledTimes(1);
    expect(deleteData.status.value).toBe('deleted');
    expect(session.getToken.value).toBeNull();
    expect(localStorage.getItem('wealthforynab')).toBeNull();
    expect(localStorage.getItem('wealth-acb:ynab')).toBeNull();
    // the look and anything that isn't this app's data stay
    expect(localStorage.getItem(LOOK)).toBe('horizon');
    expect(localStorage.getItem('unrelated')).toBe('kept');
  });

  test('keeps everything when the server could not delete it', async () => {
    deleteUserData.mockImplementation(async () => {
      throw { response: { status: 500 } };
    });
    const { session, deleteData } = await setUp('real-session', 'ynab');

    await deleteData.deleteMyData();

    expect(deleteData.status.value).toBe('failed');
    expect(session.getToken.value).toBe('real-session');
    expect(localStorage.getItem('wealthforynab')).not.toBeNull();
    expect(localStorage.getItem('wealth-acb:ynab')).not.toBeNull();
  });

  test('asks to sign in again when the session has run out', async () => {
    deleteUserData.mockImplementation(async () => {
      throw { response: { status: 401 } };
    });
    const { deleteData } = await setUp('old-session', 'ynab');

    await deleteData.deleteMyData();

    expect(deleteData.status.value).toBe('signed-out');
  });

  test('only clears this browser for sample data, which was never sent anywhere', async () => {
    const { session, deleteData } = await setUp('mock-session', 'dummy');
    expect(deleteData.hasAccount.value).toBe(false);

    await deleteData.deleteMyData();

    expect(deleteUserData).not.toHaveBeenCalled();
    expect(deleteData.status.value).toBe('deleted');
    expect(session.getToken.value).toBeNull();
    expect(localStorage.getItem('wealthforynab')).toBeNull();
  });
});

describe('deleteUserData', () => {
  test('sends a DELETE for the signed-in user', async () => {
    vi.doUnmock('@/api/YnabDataApi');
    vi.resetModules();
    const axios = (await import('axios')).default;
    const del = vi.fn().mockResolvedValue({ data: { deleted: true } });
    vi.spyOn(axios, 'create').mockReturnValue({ delete: del } as unknown as ReturnType<typeof axios.create>);
    const { YnabDataApi } = await import('@/api/YnabDataApi');

    await new YnabDataApi('token').deleteUserData();

    expect(del).toHaveBeenCalledWith('/user-data');
    vi.restoreAllMocks();
  });
});
