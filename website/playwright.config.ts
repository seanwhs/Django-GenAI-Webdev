import { defineConfig } from "@playwright/test";

const PORT = 4173;
const BASE = "/django-genai-webdev/";

export default defineConfig({
  testDir: "tests/e2e",
  timeout: 30_000,
  retries: 0,
  use: {
    baseURL: process.env.E2E_BASE ?? `http://127.0.0.1:${PORT}${BASE}`,
    viewport: { width: 1280, height: 800 },
  },
  webServer: {
    command: "VITE_BASE=/django-genai-webdev/ npm run preview -- --host 127.0.0.1 --port 4173 --strictPort",
    url: `http://127.0.0.1:${PORT}${BASE}`,
    reuseExistingServer: false,
    timeout: 60_000,
  },
  projects: [{ name: "chromium", use: { browserName: "chromium" } }],
});
