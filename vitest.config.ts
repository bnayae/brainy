import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "jsdom",
    include: ["{packages,games,apps}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
  },
});
