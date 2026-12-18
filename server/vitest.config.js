import { defineConfig } from 'vitest/config'

export default defineConfig({
  test: {
    testTimeout: 20000,
    env: {
      DB_DRIVER: 'memory',
      // Tests that open or click immediately are not exercising the delivery quiet window.
      // Files that do set config.ignoreOpensWithinSeconds themselves.
      IGNORE_OPENS_WITHIN_SECONDS: '0',
      IGNORE_PROXY_OPENS_WITHIN_SECONDS: '0',
      IGNORE_CLICKS_WITHIN_SECONDS: '0',
      API_BASE_URL: 'https://api.example.test',
    },
  },
})
