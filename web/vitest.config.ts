import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

// Unit tests. The browser checks in tests/browser run with Playwright instead (npm run test:browser).
export default mergeConfig(viteConfig, defineConfig({
  test: {
    globals: true,
    include: ['src/**/*.test.ts', 'tests/unit/**/*.test.ts'],
  },
}))
