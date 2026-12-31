import { defineConfig } from "vitest/config";
import { licencesPlugin } from "./apps/web/licences";

export default defineConfig({
  plugins: [licencesPlugin()],
  test: {
    environment: "jsdom",
    include: ["{packages,games,apps}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
  },
});
