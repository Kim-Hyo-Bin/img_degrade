const { defineConfig, devices } = require('@playwright/test');

module.exports = defineConfig({
  testDir: './tests',
  timeout: 30_000,
  fullyParallel: false,
  retries: 0,
  reporter: [['list']],
  use: {
    baseURL: 'http://127.0.0.1:4173',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure'
  },
  webServer: {
    command: 'python3 -m http.server 4173 --bind 127.0.0.1',
    url: 'http://127.0.0.1:4173',
    reuseExistingServer: true,
    timeout: 30_000
  },
  projects: [
    { name: 'small-mobile', use: { browserName: 'chromium', viewport: { width: 280, height: 700 } } },
    { name: 'mobile', use: { browserName: 'chromium', viewport: { width: 390, height: 844 } } },
    { name: 'web', use: { browserName: 'chromium', viewport: { width: 1024, height: 768 } } },
    { name: 'large-desktop', use: { browserName: 'chromium', viewport: { width: 1440, height: 900 } } }
  ]
});
