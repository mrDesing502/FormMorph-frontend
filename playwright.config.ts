import { defineConfig, devices } from '@playwright/test';
import { API_URL, APP_URL } from './tests/e2e/constants';

const ci = Boolean(process.env.CI);
// `E2E_REUSE=1`: usa los servidores que ya estén arriba, para iterar o correr dos suites a la vez.
const reuse = !ci && process.env.E2E_REUSE === '1';

export default defineConfig({
  testDir: 'tests/e2e',
  outputDir: 'test-results',
  fullyParallel: true,
  forbidOnly: ci,
  workers: ci ? 2 : 4,
  retries: 0,
  reporter: ci ? [['dot'], ['html', { open: 'never' }]] : 'dot',
  use: {
    ...devices['Desktop Chrome'],
    baseURL: APP_URL,
    locale: 'es-GT',
    timezoneId: 'America/Guatemala',
    trace: 'retain-on-failure',
  },
  projects: [
    { name: 'setup', testMatch: /.*\.setup\.ts/ },
    { name: 'chromium', dependencies: ['setup'] },
  ],
  // Por defecto, servidores propios y nuevos: base vacía y contadores de rate limit a cero.
  // Si un puerto está ocupado, Playwright falla sin tocar el proceso ajeno.
  webServer: [
    {
      command: 'node tests/e2e/server/backend.ts',
      url: `${API_URL}/health`,
      reuseExistingServer: reuse,
      timeout: 180_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 10_000 },
    },
    {
      command: 'npm run build:e2e && node tests/e2e/server/web.ts',
      url: APP_URL,
      reuseExistingServer: reuse,
      timeout: 120_000,
      gracefulShutdown: { signal: 'SIGTERM', timeout: 5_000 },
    },
  ],
});
