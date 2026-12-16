import { defineConfig } from "@playwright/test";

const baseURL = "http://127.0.0.1:5187";
export default defineConfig({
  testDir: "./tests",
  timeout: 60000,
  reporter: "list",
  use: {
    baseURL,
    channel: process.platform === "win32" ? "msedge" : undefined,
    screenshot: "only-on-failure",
    viewport: { width: 960, height: 540 },
  },
});
