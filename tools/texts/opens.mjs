// node tools/texts/opens.mjs <language>   Opens the content of every game and every street in another language, as the app
// does. A line that grew in the translation can break a rule of the content, and then the place doesn't open at all.
// `cli.mjs check` runs it, each language in a process of its own.
import { readdirSync, readFileSync } from "node:fs";
import { runnerImport } from "vite";
import { books } from "./books.mjs";

const language = process.argv[2];
process.env.VITE_LANGUAGES = `he,${language}`;
const open = async (file, plugins = []) =>
  (
    await runnerImport(`${process.cwd()}/${file}`, {
      configFile: false,
      logLevel: "error",
      plugins,
      define: { "import.meta.env.VITE_LANGUAGES": JSON.stringify(process.env.VITE_LANGUAGES) },
    })
  ).module;
const { textsPlugin, twoWays } = await open("apps/web/texts.ts");
const { keyOf } = await open("packages/language/src/key.ts");

const book = books(language);
const ways = twoWays({ [language]: book });
const words = {};
for (const [path, rows] of Object.entries(book))
  for (const [he, said] of Object.entries(rows)) words[keyOf(he) + (ways.get(`${path}\n${he}`) ?? "")] = said;

// As much of a browser as the content needs on its way in.
globalThis.fetch = async () => ({ ok: true, json: async () => words });
globalThis.localStorage = { getItem: () => language, setItem() {} };
globalThis.document = {
  createElement: () => ({ getContext: () => null, style: {} }),
  head: { append() {} },
  documentElement: {},
};

const streets = [
  ...readFileSync("games/street-tasks/src/sign.ts", "utf8").matchAll(/import\("\.\/(view\/[\w-]+)"\)/g),
].map((m) => `games/street-tasks/src/${m[1]}.ts`);
const games = readdirSync("games")
  .filter((g) => g !== "street-tasks")
  .filter((g) => !readFileSync(`games/${g}/src/sign.ts`, "utf8").includes('languages: ["he"]'))
  .map((g) => `games/${g}/src/index.ts`);
if (!streets.length) throw new Error("No streets in games/street-tasks/src/sign.ts");

let broken = 0;
for (const file of [...games, ...streets])
  try {
    await open(file, [textsPlugin(["he", language])]);
  } catch (e) {
    broken++;
    const why = e.issues?.map((i) => `${i.path.join(".")}: ${i.message}`) ?? [e.message];
    console.error(`${language} ${file} doesn't open:\n  ${why.join("\n  ")}`);
  }
if (!broken) console.log(`${language}: all ${games.length + streets.length} games and streets open`);
process.exit(broken ? 1 : 0);
