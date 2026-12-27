import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router';
import Landing from '../views/Landing.vue';
import useSession from '../composables/session';
import useBackend from '@/composables/backend';
import { BackendType } from '@/composables/types';
import { features } from '@/features';

declare module 'vue-router' {
  interface RouteMeta {
    requiresLogin?: boolean;
  }
}

// The landing page, where most visits start, comes with the first download; every other view loads on demand,
// so a visit to the landing page doesn't download the app's shell, and Chart.js arrives with the first chart.
const routes: Array<RouteRecordRaw> = [
  {
    path: '/',
    name: 'Landing',
    component: Landing,
  },
  {
    path: '/login',
    name: 'Login',
    component: () => import('../views/Login.vue'),
  },
  {
    path: '/logout',
    name: 'Logout',
    component: () => import('../views/Logout.vue'),
  },
  // Mock data mode: only in builds with VITE_APP_MOCK_DATA=true, never in production.
  ...(import.meta.env.VITE_APP_MOCK_DATA === 'true'
    ? [{ path: '/mock', name: 'Mock', component: () => import('../views/Mock.vue') } satisfies RouteRecordRaw]
    : []),
  {
    path: '/app',
    component: () => import('../views/Main.vue'),
    meta: { requiresLogin: true },
    children: [
      {
        path: '/app',
        name: 'Net Worth',
        component: () => import('../views/NetWorth.vue'),
      },
      {
        path: '/app/income',
        name: 'Income',
        component: () => import('../views/Income.vue'),
      },
      {
        path: '/app/room',
        name: 'Contribution Room',
        component: () => import('../views/Room.vue'),
      },
      {
        path: '/app/gains',
        name: 'Capital Gains',
        component: () => import('../views/Gains.vue'),
      },
      {
        path: '/app/stats/:view?',
        name: 'Stats',
        component: () => import('../views/Stats.vue'),
      },
      {
        path: '/app/forecast',
        name: 'Forecast',
        component: () => import('../views/CashFlow.vue'),
      },
      // Deletes everything the app keeps about the user, on request (YNAB requires it); in every build.
      {
        path: '/app/delete-data',
        name: 'Delete Data',
        component: () => import('../views/DeleteData.vue'),
      },
      // The tax estimate: only in builds with the tax feature on (off in prod for now)
      ...(features.tax
        ? [
            {
              path: '/app/tax',
              name: 'Tax',
              component: () => import('../views/Tax.vue'),
            } satisfies RouteRecordRaw,
          ]
        : []),
      // The retirement planner: only in builds with the planner feature on (off in prod for now)
      ...(features.planner
        ? [
            {
              path: '/app/retirement',
              name: 'Retirement',
              component: () => import('../views/Retirement.vue'),
            } satisfies RouteRecordRaw,
          ]
        : []),
    ],
  },
];

const router = createRouter({
  history: createWebHistory(import.meta.env.BASE_URL),
  routes,
});

router.beforeEach(to => {
  const { quickVerify } = useSession();
  const { activeBackendType, setActiveBackend } = useBackend();

  const validSession = quickVerify();

  if (to.meta.requiresLogin && !validSession) return '/';

  if (to.meta.requiresLogin && activeBackendType.value === BackendType.none) {
    setActiveBackend(BackendType.ynab);
  }

  // already logged in and going to /login
  if (to.name === 'Login' && validSession) return '/app';
});

export default router;
