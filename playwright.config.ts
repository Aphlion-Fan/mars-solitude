import { defineConfig } from "@playwright/test";
export default defineConfig({
  testMatch: "**/*.spec.ts",
  use: {
    actionTimeout: 6000,
    baseURL: "http://127.0.0.1:4174",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: {
    command:
      "npx vite preview --host 127.0.0.1 --port 4174 --strictPort --bypass-lock",
    url: "http://127.0.0.1:4174",
  },
  timeout: 60000,
});
