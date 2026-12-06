import { defineConfig, devices } from '@playwright/test'

export default defineConfig({
  testDir: './tests',
  testMatch: '**/*.spec.ts',
  fullyParallel: true,
  workers: 2,
  use: {
    ...devices['Desktop Chrome'],
    viewport: { width: 1440, height: 900 },
    baseURL: 'http://127.0.0.1:4180/floorplan/',
    launchOptions: { executablePath: process.env.FLOORPLAN_CHROMIUM || undefined },
  },
  webServer: {
    command: 'npm run preview -- --host 127.0.0.1 --port 4180 --strictPort --base /floorplan/',
    url: 'http://127.0.0.1:4180/floorplan/',
    reuseExistingServer: !process.env.CI,
  },
})
