import { defineConfig, devices } from '@playwright/test';

const PORT = 4180;

// Runs against the production build, so the Content-Security-Policy is active. The API is faked
// in tests/e2e/fake-api.ts.
export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  use: {
    ...devices['Desktop Chrome'],
    baseURL: `http://localhost:${PORT}`,
    trace: 'retain-on-failure',
    launchOptions: { executablePath: process.env.CHROME_PATH || undefined },
  },
  webServer: {
    command: `npm run build && npm run preview -- --port ${PORT} --strictPort`,
    env: { VITE_API_BASE_URL: '' },
    url: `http://localhost:${PORT}`,
    reuseExistingServer: false,
  },
});
