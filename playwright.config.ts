import { defineConfig } from '@playwright/test';

const PORT = 4_321;

/*
 * Testes de ponta a ponta: um navegador de computador faz o papel do administrador
 * e vários "celulares" (janelas no tamanho de telefone) entram na sala.
 * PW_CHANNEL=chrome usa o Chrome instalado no computador em vez do Chromium do Playwright.
 */
export default defineConfig({
  testDir: 'tests/e2e',
  timeout: 60_000,
  fullyParallel: false,
  workers: 1,
  reporter: [['list']],
  outputDir: 'test-results',
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    locale: 'pt-BR',
    ...(process.env.PW_CHANNEL ? { channel: process.env.PW_CHANNEL } : {}),
  },
  webServer: {
    command: `npm run build && node dist/server/index.js --no-open --port ${PORT}`,
    url: `http://127.0.0.1:${PORT}/api/info`,
    reuseExistingServer: false,
    timeout: 120_000,
  },
});
