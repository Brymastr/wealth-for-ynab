/**
 * Features that can be switched off per build. Each is on only when its VITE_APP_FEATURE_* value is "true",
 * which .env.development sets for the dev site, local runs and the mock build. The production build leaves them
 * unset, so prod has them off. The API has a matching switch for Questrade (template.yml FeatureQuestrade).
 */
const on = (value: string | undefined) => value === 'true';

export const features = {
  /** Questrade sync on the Capital Gains page. */
  questrade: on(import.meta.env.VITE_APP_FEATURE_QUESTRADE),
  /** The retirement planner, a Pro feature: off in prod until paid plans exist. */
  planner: on(import.meta.env.VITE_APP_FEATURE_PLANNER),
  /** The tax estimate page: browser-only, so it adds nothing to run. Off in prod until it's released. */
  tax: on(import.meta.env.VITE_APP_FEATURE_TAX),
} as const;
