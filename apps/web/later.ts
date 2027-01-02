import { matchesGlob } from "node:path";
import type { Plugin } from "vite";
import parts from "./later.json" with { type: "json" };

const FROM = "packages/world/assets/";
const within = (file: string, globs: readonly string[]) => globs.some((g) => matchesGlob(file, g));

/**
 * The part that a file belongs to, by the names it has in the repository: later.json says which files aren't in the
 * install of the Android app. The same picture under two names is one file, and it is in the install if one of them is.
 */
export function partOf(names: readonly string[]): string | undefined {
  const of = names.map((name) => {
    const file = name.replaceAll("\\", "/").split(FROM)[1];
    if (file === undefined) return undefined;
    return Object.entries(parts).find(([, p]) => within(file, p.files) && !within(file, p.stays))?.[0];
  });
  return of.every((p) => p === of[0]) ? of[0] : undefined;
}

/** Writes later.json into the build: for every part, the files as they are called there. apps/android/split.mjs reads it. */
export const laterPlugin = (): Plugin => ({
  name: "later",
  apply: "build",
  generateBundle(_, bundle) {
    const files: Record<string, string[]> = Object.fromEntries(Object.keys(parts).map((p) => [p, []]));
    for (const it of Object.values(bundle)) {
      if (it.type !== "asset") continue;
      const part = partOf(it.originalFileNames);
      if (part) files[part]?.push(it.fileName);
    }
    // A build in Hebrew alone has nothing in English.
    for (const [part, list] of Object.entries(files))
      if (!list.length && !(part === "english" && process.env.VITE_LANGUAGES === "he"))
        this.error(`No file of the build belongs to the part ${part} (later.json)`);
    this.emitFile({ type: "asset", fileName: "later.json", source: `${JSON.stringify(files, null, 1)}\n` });
  },
});
