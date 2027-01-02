// The translations: one file for each part of the repository, in languages/<language>/. In it, for every file of the code,
// the Hebrew and what is said instead.
import { execFileSync } from "node:child_process";
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join, matchesGlob, resolve } from "node:path";
import { HEBREW, read, readContent } from "./read.mjs";

/** The build runs from apps/web, and the tools from the top. */
const ROOT = resolve(import.meta.dirname, "../..");
const at = (...path) => join(ROOT, ...path);

/** Which book the texts of a file are in: a game, a package, and the large places of the world each by itself. */
export function bookOf(path) {
  const p = path.split("/");
  if (p[0] !== "games" && path.startsWith("packages/world/src/"))
    return p.length > 4 ? `world-${p[3]}` : "world";
  if (path.startsWith("games/street-tasks/src/view/") && p.length > 5) return `street-tasks-${p[4]}`;
  return p[1];
}
const isCode = (f) =>
  /^(apps\/web|games\/[^/]+|packages\/[^/]+)\/src\/.*\.(tsx?|json)$/.test(f) && !/\.(test|d)\.tsx?$/.test(f);

const skips = Object.keys(JSON.parse(readFileSync(at("languages/skip.json"), "utf8"))).filter(
  (k) => k !== "//",
);
export const skipped = (path) => skips.some((glob) => matchesGlob(path, glob));

/** Every file with Hebrew that players read, and its texts. */
export function gather(
  files = execFileSync("git", ["ls-files", "-co", "--exclude-standard"], {
    cwd: ROOT,
    encoding: "utf8",
  }).split("\n"),
) {
  return files
    .filter((f) => isCode(f) && !skipped(f) && existsSync(at(f)))
    .flatMap((path) => {
      const code = readFileSync(at(path), "utf8");
      if (!HEBREW.test(code)) return [];
      const texts = path.endsWith(".json")
        ? readContent(code)
        : read(code, path).texts.filter((t) => t.kind !== "way" && t.kind !== "divide");
      return texts.length ? [{ path, code, texts }] : [];
    });
}

/** What is beside the books: the fixed words, and what was looked at and let be. */
const OWN = ["terms.json", "looked-at.json", "signs.json"];
const isBook = (f) => f.endsWith(".json") && !OWN.includes(f);

/** All the books of a language: file, then Hebrew, then what is said. */
export function books(language) {
  const dir = at("languages", language);
  const all = {};
  if (existsSync(dir))
    for (const f of readdirSync(dir).filter(isBook))
      Object.assign(all, JSON.parse(readFileSync(`${dir}/${f}`, "utf8")));
  return all;
}
/** Writes them back, in the order of the code, so that two people who add to different places don't meet. */
export function write(language, all, sources) {
  const dir = at("languages", language);
  const order = new Map(sources.map((s) => [s.path, [...new Set(s.texts.map((t) => t.said))]]));
  const out = {};
  for (const path of [...order.keys()].sort()) {
    const has = all[path];
    if (!has) continue;
    const rows = order.get(path).filter((said) => has[said] !== undefined);
    if (!rows.length) continue;
    out[bookOf(path)] ??= {};
    out[bookOf(path)][path] = Object.fromEntries(rows.map((said) => [said, has[said]]));
  }
  if (existsSync(dir))
    for (const f of readdirSync(dir).filter((f) => isBook(f) && !out[f.slice(0, -5)])) rmSync(`${dir}/${f}`);
  for (const [book, rows] of Object.entries(out)) {
    const file = `${dir}/${book}.json`;
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, `${JSON.stringify(rows, null, 2)}\n`);
  }
}
