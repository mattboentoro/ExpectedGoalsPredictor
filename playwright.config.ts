import { defineConfig } from '@playwright/test'

const baseURL = 'http://127.0.0.1:4179'

export default defineConfig({
  testDir: './tests',
  use: {
    baseURL,
    channel: process.env.PW_CHANNEL,
    viewport: { width: 1366, height: 768 },
  },
  webServer: {
    command: 'node server.mjs --dev',
    env: { PORT: '4179' },
    url: baseURL,
  },
})
