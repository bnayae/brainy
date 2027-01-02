import { expect, test } from "vitest";
import { checkLooks } from "./looks.mjs";

const app = {
  "packages/ui/src/tokens.css":
    ":root { --ink: #ffffff; --veil: rgb(0 0 0 / 0.7); --radius: 22px; --halo: #000000; }",
  "packages/ui/src/styles.css":
    ".b-panel { background: var(--veil); border-radius: var(--radius); backdrop-filter: var(--veil); }",
  "games/x/src/view/game.css":
    "/* #fff is a colour */ .x { color: var(--ink); width: var(--w, 3px); } @media (min-width: 1px) { .x-dot { border-radius: 50%; background: var(--ink); } }",
  "games/x/src/view/Game.tsx": 'const name = "#1";',
};
const check = (more = {}) => {
  const files = { ...app, ...more };
  return checkLooks(Object.keys(files), (f) => files[f]).join("\n");
};
const css = (text) => check({ "games/x/src/view/game.css": text });

test("a game that only uses the shared look passes", () => {
  expect(check()).toBe("");
});
test.each([
  [".x { color: #ff3d8b; }", "colour"],
  [".x { background: linear-gradient(rgb(0 0 0 / 0.5), transparent); }", "colour"],
  [".x { corner-shape: bevel round; }", "panel"],
  [".x { background: var(--veil); }", "panel"],
  ["@media (min-width: 1px) { .x { backdrop-filter: blur(3px); } }", "panel"],
  [".x { border-radius: var(--radius); background: var(--ink); }", "panel"],
  [".x { border-radius: 14px 5px; }", "corners"],
  [".x { box-shadow: 3px 4px 0 var(--ink); }", "shadow"],
  [".x { font: 600 1rem / 1 Arial; }", "font"],
  [".x { color: var(--shine); }", "--shine isn't in"],
])("%s is stopped", (text, why) => {
  expect(css(text)).toContain(why);
});
test("a colour inside a screen is stopped too, and one inside the 3D world is not", () => {
  expect(check({ "games/x/src/view/Game.tsx": 'const c = { background: "#2a2f40" };' })).toContain("#2a2f40");
  expect(check({ "packages/world/src/roof.ts": 'const c = "#2a2f40";' })).toBe("");
});
test("words over the world have no box, and only lettering() paints what is behind them", () => {
  expect(check({ "packages/world/src/yard/post.ts": "c.fillStyle = sign.back;" })).toContain("no box");
  expect(check({ "packages/world/src/street/marks.ts": "c.shadowColor = sign.back;" })).toBe("");
});
test("the shared parts take their colours from the one place", () => {
  expect(check({ "packages/ui/src/over.css": ".b-over { color: #ffffff; }" })).toContain("tokens.css");
});
test("nothing lies over the world in a way that a phone can't draw or that gets lost on the way", () => {
  const ui = (text) => check({ "packages/ui/src/over.css": text });
  expect(ui(".b-over { mask: linear-gradient(transparent, black); }")).toContain("mask");
  expect(css(".x { mask-image: linear-gradient(transparent, black); }")).toContain("mask");
  expect(ui(".b-x { backdrop-filter: blur(3px); -webkit-backdrop-filter: blur(3px); }")).toContain("before");
  expect(ui(".b-x { -webkit-backdrop-filter: blur(3px); backdrop-filter: blur(3px); }")).toBe("");
});
test("painted words and dates go by the language that was chosen", () => {
  const ts = (text) => check({ "packages/world/src/yard/post.ts": text });
  expect(ts('c.direction = "rtl";')).toContain("`dir`");
  expect(ts('new Intl.DateTimeFormat("he", {})')).toContain("`language`");
  expect(ts("c.direction = dir;")).toBe("");
});
