// node tools/texts/cli.mjs check [language]          What is missing, old or wrong. Runs in `npm run check`.
// node tools/texts/cli.mjs todo <language> [path…]   What waits for a translation, with all that a translator has to know.
// node tools/texts/cli.mjs put <language> <file>     Takes translations in: {path: {Hebrew: said}}.
// The whole way is in .agents/skills/add-language/SKILL.md.
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync } from "node:fs";
import { pathToFileURL } from "node:url";
import { books, gather, write } from "./books.mjs";
import { HEBREW } from "./read.mjs";

/** The values in it: {0}, and {name} where the content itself is filled in. What stands in the ways of a plural isn't one. */
const marks = (s) =>
  [
    ...new Set(
      [...s.replace(/(\{\d+), plural,([^{}]*\{[^{}]*\})+[^{}]*\}/g, "$1}").matchAll(/\{(\w+)\}/g)].map(
        (m) => m[1],
      ),
    ),
  ]
    .sort()
    .join();
const edges = (s) => [/^\s*/.exec(s)[0], /\s*$/.exec(s)[0]].join("|");
/** Numbers written as digits. They are facts, and none may change on the way. */
const digits = (s) =>
  s
    .replace(/\{\d+, plural,[^{}]*(\{[^{}]*\}[^{}]*)+\}/g, "")
    .replace(/\{\d+\}/g, "")
    .replace(/\b3D\b/g, "")
    .replace(/(\d),(?=\d{3}\b)/g, "$1")
    .match(/\d+/g)
    ?.sort()
    .join() ?? "";

/** The most letters that a text takes: of each plural, its longest way. */
const longest = (s) =>
  s.replace(/\{\d+, plural,((?:[^{}]*\{[^{}]*\})+)\s*\}/g, (_, ways) =>
    [...ways.matchAll(/\{([^{}]*)\}/g)].map((m) => m[1]).reduce((a, b) => (b.length > a.length ? b : a)),
  ).length;

/** What is wrong with one translation, in words, or nothing. */
export function faults(he, said, { terms = {} } = {}) {
  const out = [];
  if (typeof said !== "string" || !said.trim()) return ["empty"];
  if (HEBREW.test(said)) out.push("Hebrew is left in it");
  if (marks(he) !== marks(said)) out.push(`the values are {${marks(he)}} and not {${marks(said)}}`);
  if (edges(he) !== edges(said)) out.push("the spaces at its edges are different");
  if (digits(he) !== digits(said))
    out.push(`the numbers are ${digits(he) || "none"} and not ${digits(said) || "none"}`);
  // English needs about a third more letters than Hebrew. Much more than that was explained and not translated.
  // Of a plural only one way is on the screen at a time.
  const shown = longest(said);
  if (shown > he.length * 1.6 + 10) out.push(`it is ${shown} letters long, and the Hebrew ${he.length}`);
  // The longer word first, so that what is inside another word isn't taken for it.
  let left = he;
  const here = Object.entries(terms)
    .sort(([a], [b]) => b.length - a.length)
    .filter(([word]) => {
      const is = left.includes(word);
      left = left.replaceAll(word, " ");
      return is;
    });
  for (const [word, { is, not = [] }] of here)
    for (const bad of not) {
      // "Not a row" holds only where nothing else in the text is a row.
      const rightful = here.some(([other, term]) => other !== word && term.is === bad);
      if (!rightful && new RegExp(`\\b${bad}\\b`, "i").test(said))
        out.push(`"${word}" is "${is}", and not "${bad}"`);
    }
  return out;
}
const own = (language, name) => {
  const file = `languages/${language}/${name}.json`;
  return existsSync(file) ? JSON.parse(readFileSync(file, "utf8")) : {};
};
/** The fixed words of a language. */
export const termsOf = (language) => own(language, "terms");

/** Everything about a language next to the code as it is now. */
export function compare(language, sources = gather(), all = books(language)) {
  const terms = termsOf(language);
  // What the rules below find and somebody looked at and let be, with the reason.
  const fine = own(language, "looked-at");
  const missing = [];
  const wrong = [];
  const now = new Map(sources.map((s) => [s.path, new Set(s.texts.map((t) => t.said))]));
  for (const { path, texts } of sources)
    for (const said of new Set(texts.map((t) => t.said))) {
      const is = all[path]?.[said];
      if (is === undefined) missing.push({ path, said });
      else if (!fine[said])
        for (const f of faults(said, is, { terms })) wrong.push(`${path}: "${said}" → "${is}": ${f}`);
    }
  // What the code doesn't say any more. A changed text is one that went and one that is missing.
  const old = Object.entries(all).flatMap(([path, rows]) =>
    Object.keys(rows)
      .filter((said) => !now.get(path)?.has(said))
      .map((said) => ({ path, said })),
  );
  return { missing, wrong, old, count: [...now.values()].reduce((n, s) => n + s.size, 0) };
}

/** What a translator gets: each text with the lines around it and with what stands in its places. */
function todo(language, only) {
  const sources = gather();
  const { missing } = compare(language, sources);
  const want = new Set(missing.map((m) => `${m.path}\n${m.said}`));
  return sources
    .filter(({ path }) => !only.length || only.some((o) => path.startsWith(o)))
    .flatMap(({ path, code, texts }) => {
      const mine = texts.filter((t) => want.has(`${path}\n${t.said}`));
      if (!mine.length) return [];
      return [{ path, code, texts: mine.map(({ said, values, kind, at }) => ({ said, values, at, kind })) }];
    });
}

function main([what = "check", language, ...rest]) {
  if (what === "todo") return console.log(JSON.stringify(todo(language, rest), null, 1));
  const sources = gather();
  if (what === "put") {
    const all = books(language);
    for (const [path, rows] of Object.entries(JSON.parse(readFileSync(rest[0], "utf8"))))
      all[path] = { ...all[path], ...rows };
    write(language, all, sources);
    return;
  }
  const open = (process.env.VITE_LANGUAGES ?? "he,en").split(",");
  let bad = false;
  for (const l of language ? [language] : readdirSync("languages").filter((f) => !f.includes("."))) {
    const { missing, wrong, old, count } = compare(l, sources);
    console.log(
      `${l}: ${count - missing.length} of ${count} texts, ${old.length} are of texts that aren't there any more`,
    );
    for (const w of wrong) console.error(`✗ ${w}`);
    // A language that players have must be whole. Until then what is missing is only counted.
    const must = open.includes(l);
    if (must)
      for (const m of missing.slice(0, 40)) console.error(`✗ ${m.path}: "${m.said}" has no translation`);
    bad ||= wrong.length > 0 || (must && missing.length > 0);
    // And the places open with these words in them.
    bad = spawnSync("node", ["tools/texts/opens.mjs", l], { stdio: "inherit" }).status !== 0 || bad;
  }
  if (bad) process.exit(1);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) {
  if (process.argv[2] === "prune") {
    const l = process.argv[3];
    write(l, books(l), gather());
  } else main(process.argv.slice(2));
}

export { todo };
