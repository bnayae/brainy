import { defineConfig } from "vitest/config";
import { licencesPlugin } from "./apps/web/licences";
import { versionPlugin } from "./apps/web/version";

export default defineConfig({
  plugins: [licencesPlugin(), versionPlugin()],
  test: {
    environment: "jsdom",
    // The code is in Hebrew, and nothing turns it into another language here (docs/languages.md).
    env: { VITE_LANGUAGES: "he" },
    include: ["{packages,games,apps}/**/*.test.{ts,tsx}", "tools/**/*.test.mjs"],
  },
});
