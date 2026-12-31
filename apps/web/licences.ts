import { readFileSync } from "node:fs";
import { createRequire } from "node:module";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import type { Plugin } from "vite";
import { type Credit, credits } from "./src/about/credits";

const HERE = dirname(fileURLToPath(import.meta.url));
const COPIES = join(HERE, "src/about/licences");
const ID = "virtual:licences";

/** A file inside a package, also when the package doesn't offer it by name. */
function inPackage(file: string): string {
  const [, name = ""] = file.match(/^((?:@[^/]+\/)?[^/]+)\//) ?? [];
  // npm keeps what only the Android app needs next to everything else.
  for (const at of createRequire(import.meta.url).resolve.paths(name) ?? [])
    try {
      return readFileSync(join(at, file), "utf8");
    } catch {
      // Not in this folder.
    }
  throw new Error(`No ${file}: the row in credits.ts points to a text that isn't there`);
}

/** Lines that were broken for a wide page become whole paragraphs, so that they also read well on a phone. */
const flow = (text: string) =>
  text
    .replace(/\r/g, "")
    .replace(/^-{5,}\n/gm, "\n")
    .replace(/[^\n]{50,}\n(?=[^\n-])/g, (line) => `${line.trimEnd()} `)
    .replace(/\n{3,}/g, "\n\n")
    .trim();

export interface LicenceText {
  /** Everything that goes by this text. */
  of: string[];
  text: string;
}
/** The full texts of the licences, each one once. */
export function licenceTexts(rows: Credit[]): LicenceText[] {
  const texts = new Map<string, LicenceText>();
  for (const { name, text } of rows) {
    if (!text) continue;
    const full = flow(
      "file" in text ? inPackage(text.file) : readFileSync(join(COPIES, `${text.copy}.txt`), "utf8"),
    );
    const same = texts.get(full) ?? { of: [], text: full };
    same.of.push("file" in text ? name : `${name}: ${text.notice}`);
    texts.set(full, same);
  }
  return [...texts.values()];
}

/** The package that a file came from. Work of others that a package carries inside it counts by itself. */
export function sourceOf(path: string): string | undefined {
  const inside = path.replaceAll("\\", "/").split("?")[0]?.split("node_modules/").pop();
  if (!inside || !path.includes("node_modules/")) return;
  if (inside.startsWith("three/examples/jsm/libs/")) return inside;
  return inside.match(/^(?:@[^/]+\/)?[^/]+/)?.[0];
}
/** What goes out although no row tells who made it. */
export function withoutCredit(paths: string[], rows: Credit[]): string[] {
  const known = new Set(rows.flatMap((c) => c.packages ?? []));
  return [...new Set(paths.map(sourceOf))].filter((p): p is string => !!p && !known.has(p));
}

/** Gives the About page the texts of the licences, and stops a build that carries something without credit. */
export function licencesPlugin(): Plugin {
  return {
    name: "licences",
    resolveId: (id) => (id === ID ? `\0${ID}` : undefined),
    load(id) {
      if (id === `\0${ID}`) return `export default ${JSON.stringify(licenceTexts(credits))}`;
    },
    generateBundle(_, bundle) {
      const paths = Object.values(bundle).flatMap((out) =>
        out.type === "chunk"
          ? Object.entries(out.modules).flatMap(([id, m]) => (m.renderedLength ? [id] : []))
          : out.originalFileNames,
      );
      const missing = withoutCredit(paths, credits);
      if (missing.length)
        this.error(
          `No row in apps/web/src/about/credits.ts for: ${missing.join(", ")}. Check its licence first.`,
        );
    },
  };
}
