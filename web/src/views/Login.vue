<template>
  <div
    class="flex h-screen flex-col justify-center bg-slate-950 text-center text-xl font-medium whitespace-nowrap text-slate-300"
  >
    <span>{{ text }}</span>
  </div>
</template>

<script setup lang="ts">
import { apiUrl } from '@/api/constants';
import useSession from '@/composables/session';
import { computed, onMounted, ref } from 'vue';
import { useRouter, useRoute } from 'vue-router';

type LoginStatus = 'pending' | 'loggedIn' | 'loggedOut';

const router = useRouter();
const route = useRoute();
const { setToken, setExpiration } = useSession();

const loginStatus = ref<LoginStatus>('loggedOut');
const text = computed(() => {
  switch (loginStatus.value) {
    case 'loggedIn':
      return 'Success!';
    case 'loggedOut':
    default:
      return 'Logging in...';
  }
});

const override = ref(false);

function loggedIn(sessionToken: string, sessionExpiration: number) {
  setToken(sessionToken);
  setExpiration(sessionExpiration);
  loginStatus.value = 'loggedIn';

  // Straight into the app: a pause here only made every sign-in slower
  router.replace('/app');
}

function ynabLogin() {
  const url = `${apiUrl}/auth/ynab/login`;
  loginStatus.value = 'pending';
  location.replace(url);
}

// The API hands the session over in the fragment (#sessionToken=...), which never reaches a server; older
// sign-ins used the query string. Either way it's taken out of the address bar and history straight away.
function sessionFromUrl() {
  const fragment = new URLSearchParams(route.hash.replace(/^#/, ''));
  const sessionToken = fragment.get('sessionToken') ?? route.query.sessionToken;
  const sessionExpiration = fragment.get('sessionExpiration') ?? route.query.sessionExpiration;
  if (typeof sessionToken !== 'string' || typeof sessionExpiration !== 'string') return null;
  window.history.replaceState(window.history.state, '', route.path);
  return { sessionToken, sessionExpiration };
}

onMounted(async () => {
  const session = sessionFromUrl();
  if (session) {
    override.value = true;
    loggedIn(session.sessionToken, parseInt(session.sessionExpiration));
  } else {
    ynabLogin();
  }
});
</script>
