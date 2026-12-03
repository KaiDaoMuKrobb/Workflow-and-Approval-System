import { defineConfig, devices } from '@playwright/test';

// The seeded demo password lives in .env. Next.js loads that file for the
// server it runs, but nothing loads it for this process, so without these lines
// the journeys below authenticate with whatever fallback the spec happens to
// carry and a missing variable reads as a broken login screen. vitest.config.ts
// does the same thing for the same reason.
if (typeof process.loadEnvFile === 'function') {
  try {
    process.loadEnvFile();
  } catch {
    // Already loaded, or absent in CI, where the workflow sets the variables.
  }
}

// A container or another checkout may already hold 3000. `reuseExistingServer`
// then adopts it without a word, and the journeys run against whatever that is
// rather than this working tree. Point PLAYWRIGHT_PORT at the development
// server already running to test the code in front of you. CI leaves it unset
// and uses 3000, where nothing else is listening.
const PORT = Number(process.env.PLAYWRIGHT_PORT ?? 3000);

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60000,
  use: {
    baseURL: `http://localhost:${PORT}`,
    trace: 'on-first-retry',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: {
    // F-10 section 2.1 item 6. CI has already run `npm run build`, so the
    // smoke journeys run against the production server a release actually
    // serves. Locally the dev server stays, so a developer does not have to
    // rebuild between runs.
    command: process.env.CI ? `npx next start -p ${PORT}` : `npx next dev -p ${PORT}`,
    url: `http://localhost:${PORT}`,
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
