/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** "true" turns on the /mock page, which opens the app on made-up data with no YNAB login. Never set in prod. */
  readonly VITE_APP_MOCK_DATA?: string;
}
