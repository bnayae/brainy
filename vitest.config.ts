import { defineConfig } from "vitest/config";
import { licencesPlugin } from "./apps/web/licences";
import { versionPlugin } from "./apps/web/version";

export default defineConfig({
  plugins: [licencesPlugin(), versionPlugin()],
  test: {
    environment: "jsdom",
    include: ["{packages,games,apps}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
  },
});
