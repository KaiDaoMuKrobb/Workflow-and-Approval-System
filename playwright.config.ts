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

export default defineConfig({
  testDir: './tests/e2e',
  fullyParallel: false,
  workers: 1,
  forbidOnly: !!process.env.CI,
  retries: 0,
  timeout: 60000,
  use: {
    baseURL: 'http://localhost:3000',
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
    command: process.env.CI ? 'npx next start -p 3000' : 'npx next dev -p 3000',
    url: 'http://localhost:3000',
    reuseExistingServer: !process.env.CI,
    timeout: 120000,
  },
});
