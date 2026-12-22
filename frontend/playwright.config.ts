import { defineConfig } from "@playwright/test";
import { resolve } from "node:path";
import { loadEnvFile } from "node:process";

loadEnvFile(resolve(process.cwd(), "../.env"));

export default defineConfig({
  testDir: "./tests/e2e",
  timeout: 45000,
  workers: 1,
  reporter: "list",

  use: {
    baseURL: "http://localhost:3001",
    browserName: "chromium",
    trace: "off",
    screenshot: "off",
    video: "off",
  },
});
