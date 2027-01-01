// Keeps the logic of a game and its looks apart (AGENTS.md), so that two sessions can work on them at once.
import { posix } from "node:path";

const CODE = /\.(ts|tsx|js|jsx|mjs|css)$/;
const TEST = /\.test\.[a-z]+$/;
/** Everything the logic may bring in from outside its own folder. A list of what is allowed, so that nothing new slips by. */
const ALLOWED = ["@brainy/game-sdk"];
/** What only a page has. Without it the logic runs in a test, on a server or behind any look. */
const PAGE =
  /(?<![.\w])(document|window|localStorage|sessionStorage|navigator|matchMedia|requestAnimationFrame|getComputedStyle|ResizeObserver|HTML\w*Element)\b/;
const VISUAL = /^packages\/(ui|world)\//;

/** What a file brings in: import, export from, import() and require(). */
export function imports(text) {
  const code = strip(text);
  return [
    ...code.matchAll(
      /\b(?:import|export)\s(?:[^"'`;]*?\sfrom\s*)?["']([^"']+)["']|\b(?:import|require)\(\s*["'`]([^"'`]+)["'`]/g,
    ),
  ].map((m) => m[1] ?? m[2]);
}
const strip = (text) => text.replace(/\/\*[\s\S]*?\*\/|(?<![:"'`\w])\/\/.*$/gm, "");
const words = (text) => strip(text).replace(/"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'/g, '""');

/** `read` gives the text of a file. Returns what is wrong, in words. */
export function checkSides(files, read) {
  const problems = [];
  const games = new Map();
  for (const f of files) {
    const [, id, inside] = f.match(/^games\/([^/]+)\/src\/(.+)$/) ?? [];
    if (id) games.set(id, [...(games.get(id) ?? []), inside]);
    if (!CODE.test(f) || TEST.test(f)) continue;
    const say = (text) => problems.push(`${f}: ${text}`);
    const from = () =>
      imports(read(f)).map((name) => ({
        name,
        path: name.startsWith(".") ? posix.join(posix.dirname(f), name) : null,
      }));
    if (id) {
      const home = `games/${id}/src/`;
      if (inside.startsWith("logic/")) {
        if (!/\.ts$/.test(f)) say("the logic is only .ts: screens and styles go in view/");
        for (const { name, path } of from())
          if (path ? !(path.startsWith(`${home}logic/`) || path === `${home}logic`) : !ALLOWED.includes(name))
            say(`the logic may not import "${name}", only its own folder and ${ALLOWED.join(", ")}`);
        const page = words(read(f)).match(PAGE)?.[0];
        if (page) say(`the logic may not use "${page}": what needs a page goes in view/`);
      } else if (inside.startsWith("view/")) {
        for (const { name, path } of from())
          if (path && new RegExp(`^${home}logic/(?!index(\\.ts)?$)`).test(path))
            say(`the view takes the logic only from "../logic", not from "${name}"`);
      } else if (inside === "sign.ts") {
        // The app opens with it, so whatever it brought would be in the opening of everyone (docs/speed.md).
        if (/\bimport(?!\s*(?:type\b|\())|\bexport\s[^;=]*?\sfrom\b/.test(words(read(f))))
          say("a sign brings nothing but types, and the rest of the game only with import()");
      } else if (!/^(index\.ts|packs\/.+\.json)$/.test(inside))
        say("a game has only logic/, view/, packs/, sign.ts and index.ts, so that every file is on one side");
    } else if (VISUAL.test(f) || f.startsWith("packages/game-sdk/")) {
      for (const { name, path } of from()) {
        if (path?.startsWith("games/")) say(`shared code may not import a game ("${name}")`);
        if (f.startsWith("packages/game-sdk/") && /^(@brainy\/(ui|world)|three)/.test(name))
          say(`the contract of the games may not import "${name}"`);
      }
    }
  }
  for (const [id, inside] of games)
    for (const need of ["logic/index.ts", "view/", "index.ts", "sign.ts"])
      if (!inside.some((f) => (need.endsWith("/") ? f.startsWith(need) : f === need)))
        problems.push(`games/${id}/src/${need} is missing: a game has a logic side and a view side`);
  return problems;
}
