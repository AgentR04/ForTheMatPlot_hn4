import { existsSync } from 'node:fs'
import { defineConfig } from '@playwright/test'

const PORT = Number(process.env.E2E_PORT ?? 8123)
const local = ['../backend/.venv/Scripts/python.exe', '../backend/.venv/bin/python'].find((p) => existsSync(p))
export default defineConfig({
  testDir: 'e2e',
  workers: 2,
  timeout: 60_000,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  use: { baseURL: `http://localhost:${PORT}`, trace: 'retain-on-failure', screenshot: 'only-on-failure', locale: 'en-IN', timezoneId: 'Asia/Kolkata' },
  // Always a new server: the tests write records, and records cannot be deleted.
  webServer: { command: `"${process.env.E2E_PYTHON ?? local ?? 'python'}" e2e/serve.py ${PORT}`, url: `http://localhost:${PORT}/readyz`, timeout: 180_000, reuseExistingServer: false },
})
