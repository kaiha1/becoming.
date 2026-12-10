import { defineConfig } from "@playwright/test";
export default defineConfig({
  testDir: "e2e",
  use: {
    baseURL: "http://127.0.0.1:3010",
    launchOptions: { executablePath: process.env.CHROMIUM_PATH },
  },
  webServer: [
    {
      command: "npm run dev -- --port 3010 --strictPort",
      url: "http://127.0.0.1:3010",
      env: { VITE_SUPABASE_URL: "", VITE_SUPABASE_ANON_KEY: "" },
    },
    {
      command: "npm run dev -- --port 3011 --strictPort",
      url: "http://127.0.0.1:3011",
      env: {
        VITE_SUPABASE_URL: "http://127.0.0.1:3012",
        VITE_SUPABASE_ANON_KEY: "test-public-key",
      },
    },
  ],
});
