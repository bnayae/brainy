import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import type { Plugin } from "vite";
import { keyOf } from "../../packages/language/src/key";
import { books, skipped } from "../../tools/texts/books.mjs";
import { HEBREW, read, readContent } from "../../tools/texts/read.mjs";

/** What the app opens with: one file of texts, and not one for each of these. */
const OPENS = ["apps/web/src/main.tsx", "apps/web/src/Town.tsx"];
const root = resolve(import.meta.dirname, "../..");
const inRepo = (id: string) => relative(root, id.split("?")[0] as string).replaceAll("\\", "/");
const CONTENT = "\0texts:";

type Book = Record<string, Record<string, string>>;
/** A name for the texts of a file that is opened later. */
const nameOf = (path: string) =>
  `${path
    .replace(/\.\w+$/, "")
    .split("/")
    .filter((p) => p !== "src" && p !== "view" && p !== "index")
    .slice(-2)
    .join("-")
    .toLowerCase()}-${keyOf(path).slice(0, 4)}`;

/**
 * The same Hebrew may be said in two ways in two places. The way most of them say it is the plain one, and the others get
 * the name of their place with them.
 */
export function twoWays(all: Record<string, Book>): Map<string, string> {
  const ways = new Map<string, string>();
  for (const book of Object.values(all)) {
    const said = new Map<string, Map<string, string[]>>();
    for (const [path, rows] of Object.entries(book))
      for (const [he, is] of Object.entries(rows)) {
        const of = said.get(he) ?? new Map<string, string[]>();
        said.set(he, of.set(is, [...(of.get(is) ?? []), path]));
      }
    for (const [he, of] of said) {
      const [, ...others] = [...of.values()].sort((a, b) => b.length - a.length);
      for (const path of others.flat()) ways.set(`${path}\n${he}`, `@${keyOf(path).slice(0, 4)}`);
    }
  }
  return ways;
}

/**
 * The languages of the app (docs/languages.md). The code and the content stay in Hebrew. On the way into a build that has
 * more than one language every Hebrew text goes through `text` of @brainy/language, and its translations are written beside
 * the app: a small file for what the app opens with, and one for each place or game, which comes together with it.
 * A build in Hebrew alone (VITE_LANGUAGES=he) is left exactly as it is.
 */
export const textsPlugin = (ids = (process.env.VITE_LANGUAGES ?? "he,en").split(",")): Plugin => {
  const others = ids.filter((id) => id !== "he");
  const all: Record<string, Book> = Object.fromEntries(others.map((id) => [id, books(id) as Book]));
  const ways = twoWays(all);
  /** The Hebrew in each file of the code that went into the build, and how it is called there. */
  const texts = new Map<string, Map<string, string>>();
  const opens = new Map<string, string>();
  let serves = false;

  const call = (path: string, said: string) => {
    const place = ways.get(`${path}\n${said}`);
    const key = keyOf(said) + (place ?? "");
    const mine = texts.get(path) ?? new Map<string, string>();
    texts.set(path, mine.set(key, said));
    return place && JSON.stringify(place);
  };
  const rows = (language: string, paths: Iterable<string>) => {
    const out: Record<string, string> = {};
    for (const path of paths)
      for (const [key, said] of texts.get(path) ?? []) {
        const is = all[language]?.[path]?.[said] ?? otherwhere(language, said);
        if (is !== undefined) out[key] = is;
      }
    return out;
  };
  /** A text that moved to another file is still the same text. */
  const otherwhere = (language: string, said: string) =>
    Object.values(all[language] as Book).find((rows) => rows[said] !== undefined)?.[said];

  const content = (id: string) => {
    const path = inRepo(id);
    const json = readFileSync(id, "utf8");
    const at = new Map(readContent(json).map((t) => [t.said, call(path, t.said)]));
    const say = (v: unknown): string => {
      if (typeof v === "string")
        return at.has(v) ? `_t(${JSON.stringify(v)}${at.get(v) ? `,${at.get(v)}` : ""})` : JSON.stringify(v);
      if (Array.isArray(v)) return `[${v.map(say).join(",")}]`;
      if (v && typeof v === "object")
        return `{${Object.entries(v)
          .map(([k, one]) => `${at.has(k) ? `[${say(k)}]` : JSON.stringify(k)}:${say(one)}`)
          .join(",")}}`;
      return JSON.stringify(v);
    };
    return `import { text as _t } from "@brainy/language";\nexport default ${say(JSON.parse(json))};`;
  };

  return {
    name: "texts",
    enforce: "pre",
    configResolved(config) {
      serves = config.command === "serve";
    },
    async resolveId(what, from) {
      if (!others.length || !from || !what.endsWith(".json")) return;
      const found = await this.resolve(what, from, { skipSelf: true });
      const path = found && inRepo(found.id);
      if (!path || path.startsWith("..") || skipped(path) || !/\/src\//.test(path)) return;
      if (!HEBREW.test(readFileSync(found.id, "utf8"))) return;
      return `${CONTENT}${found.id}.js`;
    },
    load(id) {
      if (id.startsWith(CONTENT)) return content(id.slice(CONTENT.length, -3));
    },
    async transform(code, id) {
      if (!others.length || id.startsWith("\0") || !/\.tsx?$/.test(id)) return;
      const path = inRepo(id);
      // While one works on it there is no first file, so the texts wait where they are brought.
      if (path === "packages/language/src/index.ts" && serves)
        return { code: `${code}\nawait globalThis.brainyTexts;`, map: null };
      if (!/^(apps|games|packages)\/.*\/src\//.test(path) || path.startsWith("packages/language/")) return;
      const found = read(code, path);
      const no = skipped(path);
      const edits: { from: number; to: number; is: string }[] = [];
      const use = new Set<string>();
      const say = (said: string) => {
        use.add("text as _t");
        const place = call(path, said);
        return `_t(${JSON.stringify(said)}${place ? `,${place}` : ""})`;
      };
      for (const t of no ? [] : found.texts) {
        if (t.kind === "way") {
          use.add("dir as _d");
          edits.push({ ...t, is: "_d" });
        } else if (t.kind === "divide") {
          use.add("divide as _s");
          edits.push({ ...t, is: " ${_s} " });
        } else if (t.kind === "words") {
          const place = call(path, t.said);
          use.add(place ? "filled as _f" : "words as _w");
          // What stands inside it may have texts of its own, so only its beginning changes.
          edits.push({ from: t.from, to: t.from, is: place ? `_f(${place})` : "_w" });
        } else {
          const is = say(t.said);
          if (t.kind === "page")
            edits.push({ ...t, is: `${t.before ? '{" "}' : ""}{${is}}${t.after ? '{" "}' : ""}` });
          else
            edits.push({ ...t, is: t.kind === "name" ? `[${is}]` : t.kind === "attribute" ? `{${is}}` : is });
        }
      }
      for (const o of found.opens) {
        const to = await this.resolve(o.what as string, id, { skipSelf: true });
        const at = to && inRepo(to.id.replace(CONTENT, ""));
        if (!at || at.startsWith("..") || at.includes("node_modules")) continue;
        opens.set(at, nameOf(at));
        use.add("withTexts as _o");
        edits.push(
          { from: o.from, to: o.from, is: `_o(${JSON.stringify(nameOf(at))},()=>` },
          { from: o.to, to: o.to, is: ")" },
        );
      }
      for (const f of found.files) {
        const own = others.filter((l) =>
          existsSync(resolve(dirname(id), f.file.replace(/\.(\w+)$/, `.${l}.$1`))),
        );
        if (!own.length) continue;
        use.add("language as _l");
        const url = (file: string) => `new URL(${JSON.stringify(file)}, import.meta.url)`;
        edits.push({
          ...f,
          is: `(${own.map((l) => `_l===${JSON.stringify(l)}?${url(f.file.replace(/\.(\w+)$/, `.${l}.$1`))}:`).join("")}${url(f.file)})`,
        });
      }
      if (!edits.length) return;
      // From the end, so that what comes before stays where it is. Of two at one place the inner one goes first.
      let out = code;
      for (const { from, to, is } of edits.sort((a, b) => b.from - a.from || b.to - a.to))
        out = out.slice(0, from) + is + out.slice(to);
      return { code: `import { ${[...use].join(", ")} } from "@brainy/language";\n${out}`, map: null };
    },
    /** The first file waits for its texts. Those who read Hebrew have none to wait for. */
    renderChunk(code, chunk) {
      if (!others.length || !chunk.moduleIds.some((id) => inRepo(id) === OPENS[0])) return;
      if (chunk.moduleIds.some((id) => inRepo(id).startsWith("packages/language/")))
        this.error(
          "The language has to be a file of its own, or the first file waits for what it brings by itself",
        );
      return { code: `await globalThis.brainyTexts;\n${code}`, map: null };
    },
    configureServer({ middlewares }) {
      // While one works on it everything comes at once.
      middlewares.use((req, res, next) => {
        const [, language] = /\/texts\/(\w+)\/opening\.json/.exec(req.url ?? "") ?? [];
        if (!serves || !language || !all[language]) return next();
        res.setHeader("content-type", "application/json");
        const keys = Object.entries(all[language]).flatMap(([path, rows]) =>
          Object.entries(rows).map(([he, is]) => [keyOf(he) + (ways.get(`${path}\n${he}`) ?? ""), is]),
        );
        res.end(JSON.stringify(Object.fromEntries(keys)));
      });
    },
    generateBundle(_, bundle) {
      if (!others.length) return;
      const heard = new Map<string, string>();
      for (const mine of texts.values())
        for (const [key, said] of mine) {
          if (heard.has(key) && heard.get(key) !== said)
            this.error(`Two texts have one key: "${said}" and "${heard.get(key)}"`);
          heard.set(key, said);
        }
      const chunks = Object.values(bundle).filter((it) => it.type === "chunk");
      const pathOf = (id: string) => inRepo(id.startsWith(CONTENT) ? id.slice(CONTENT.length, -3) : id);
      /** All that comes with a file: itself, and what it can't begin without. */
      const comes = (from: string, seen = new Set<string>()) => {
        if (seen.has(from)) return seen;
        seen.add(from);
        for (const to of chunks.find((c) => c.fileName === from)?.imports ?? []) comes(to, seen);
        return seen;
      };
      const pathsOf = (files: Iterable<string>) =>
        [...files].flatMap((f) => (chunks.find((c) => c.fileName === f)?.moduleIds ?? []).map(pathOf));
      const holds = (path: string) => chunks.find((c) => c.moduleIds.some((id) => pathOf(id) === path));
      const first = new Set<string>();
      for (const path of OPENS) {
        const it = holds(path);
        if (it) comes(it.fileName, first);
      }
      for (const language of others) {
        const opening = rows(language, pathsOf(first));
        /** For each file that has texts: what of the code comes with it, by its number in one list. */
        const files: string[] = [];
        const code = new Set<string>();
        const numberOf = (f: string) =>
          [...code.add(f.replace(/^assets\//, ""))].indexOf(f.replace(/^assets\//, ""));
        for (const [path, name] of opens) {
          const it = holds(path);
          if (!it) continue;
          const own = [...comes(it.fileName)].filter((f) => !first.has(f));
          const mine = rows(language, pathsOf(own));
          if (!Object.keys(mine).length) continue;
          files.push([name, ...own.map(numberOf)].join(" "));
          this.emitFile({
            type: "asset",
            fileName: `texts/${language}/${name}.json`,
            source: JSON.stringify(mine),
          });
        }
        this.emitFile({
          type: "asset",
          fileName: `texts/${language}/opening.json`,
          source: JSON.stringify({ ...opening, "": [[...code].join(" "), ...files].join("\n") }),
        });
      }
    },
  };
};
