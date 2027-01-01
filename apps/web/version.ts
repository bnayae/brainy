import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";

const GRADLE = join(dirname(fileURLToPath(import.meta.url)), "../android/android/app/build.gradle");
const ID = "virtual:version";

/** The number that the version has in Google Play. It is written in one place, where the Android app is built. */
export function versionOf(gradle: string): string {
  const name = gradle.match(/^\s*versionName "(\d+\.\d+\.\d+)"$/m)?.[1];
  if (!name) throw new Error("No versionName in apps/android/android/app/build.gradle");
  return name;
}

/** Tells the site which version it was built from. */
export const versionPlugin = (): Plugin => ({
  name: "version",
  resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
  load(id) {
    if (id === `\0${ID}`) return `export default ${JSON.stringify(versionOf(readFileSync(GRADLE, "utf8")))}`;
  },
});
