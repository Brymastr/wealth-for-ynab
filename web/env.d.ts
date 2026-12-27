/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" turns on the /mock page, which opens the app on made-up data with no YNAB login. Never set in prod. */
  readonly VITE_APP_MOCK_DATA?: string;
  /** "true" turns on Ask your money. Set for dev and local runs, off in prod (see src/features.ts). */
  readonly VITE_APP_FEATURE_ASK?: string;
  /** "true" turns on Questrade sync on the Capital Gains page. Set for dev and local runs, off in prod. */
  readonly VITE_APP_FEATURE_QUESTRADE?: string;
  /** "true" turns on the tax estimate page. Set for dev and local runs, off in prod until it's released. */
  readonly VITE_APP_FEATURE_TAX?: string;
}
