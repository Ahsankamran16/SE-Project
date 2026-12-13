// End-to-end tests (QA, T-E5). Starts its own backend (fresh temporary database) and frontend
// on separate ports, so it never touches the dev database or servers on 4000 / 5173.
// Uses the Microsoft Edge already installed on Windows (no browser download). Override with E2E_CHANNEL.
import { defineConfig } from '@playwright/test';
import os from 'node:os';
import path from 'node:path';

const API_PORT = 4100;
const WEB_PORT = 5174;
const runDir = path.join(os.tmpdir(), `se-e2e-${Date.now()}`);

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  workers: 1,
  retries: 0,
  timeout: 30_000,
  reporter: [['list']],
  use: {
    baseURL: `http://localhost:${WEB_PORT}`,
    channel: process.env.E2E_CHANNEL || 'msedge',
    headless: true,
    trace: 'retain-on-failure',
  },
  outputDir: './e2e/.results',
  webServer: [
    {
      command: 'node src/server.js',
      cwd: '../backend',
      url: `http://localhost:${API_PORT}/api/health`,
      reuseExistingServer: false,
      env: {
        PORT: String(API_PORT),
        DB_PATH: path.join(runDir, 'e2e.db'),
        UPLOAD_DIR: path.join(runDir, 'uploads'),
        JWT_SECRET: 'e2e-only-secret-not-for-real-use',
        SEED_DEMO: 'true',
        ALLOW_ROLE_SIGNUP: 'true',
        CORS_ORIGIN: `http://localhost:${WEB_PORT}`,
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort --bypass-lock`,
      url: `http://localhost:${WEB_PORT}`,
      reuseExistingServer: false,
      env: { VITE_API_PROXY: `http://localhost:${API_PORT}` },
    },
  ],
});


