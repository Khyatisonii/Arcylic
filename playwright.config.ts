import { defineConfig } from '@playwright/test';

export default defineConfig({
  testDir: './e2e',
  workers: 2,
  use: { baseURL: 'http://127.0.0.1:4173', channel:'chrome', trace:'retain-on-failure' },
  webServer: {
    command:'node e2e/serve.mjs',
    url:'http://127.0.0.1:4173',
    reuseExistingServer:false
  }
});
