import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: 'tests/browser',
  // GitHub's machine draws much slower than ours.
  timeout: process.env.CI ? 300_000 : 180_000,
  fullyParallel: true,
  // Every worker draws on the processor, so more than two only slow each other down on GitHub.
  workers: process.env.CI ? 2 : 3,
  reporter: [['list']],
  use: {
    baseURL: 'http://localhost:4173',
    viewport: { width: 1280, height: 720 },
    actionTimeout: process.env.CI ? 30_000 : 15_000,
  },
  webServer: { command: 'npm run preview', url: 'http://localhost:4173', reuseExistingServer: true },
});
