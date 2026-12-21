import { defineConfig } from "vitest/config";

// Separate from vite.config.ts, which needs API_PROXY_TARGET: tests must run
// on any machine with no .env.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
