import { expect, test } from "vitest";
import { checkSides, imports } from "./sides.mjs";

const game = {
  "games/x/src/index.ts": 'import { item } from "./logic";\nimport { fits } from "./view/sizes";',
  "games/x/src/sign.ts":
    'import type { GameSign } from "@brainy/game-sdk";\nexport const sign = { game: () => import("./index") };',
  "games/x/src/logic/index.ts": 'export * from "./round";',
  "games/x/src/logic/round.ts":
    '// document the window\nimport { z } from "@brainy/game-sdk";\nconst a = "window";',
  "games/x/src/view/Game.tsx": 'import { round } from "../logic";\nimport { Button } from "@brainy/ui";',
  "games/x/src/packs/a.json": "{}",
};
const check = (more = {}) => {
  const files = { ...game, ...more };
  return checkSides(Object.keys(files), (f) => files[f]).join("\n");
};

test("a game with two clean sides passes", () => {
  expect(check()).toBe("");
  expect(check({ "games/x/src/logic/round.test.ts": 'import x from "../packs/a.json";' })).toBe("");
});

test.each([
  ['import { places } from "@brainy/world/street";', "@brainy/world/street"],
  ['import { Button } from "@brainy/ui";', "@brainy/ui"],
  ['import { useState } from "react";', "react"],
  ['import type { Mesh } from "three";', "three"],
  ['import {\n  size,\n} from "../view/sizes";', "../view/sizes"],
  ['export { size } from "../view/sizes";', "../view/sizes"],
  ['import "../view/game.css";', "../view/game.css"],
  ['const load = () => import("../view/Game");', "../view/Game"],
  ['import data from "../../../../packages/world/src/index";', "packages/world"],
])("logic that brings in looks is caught: %s", (text, name) => {
  expect(check({ "games/x/src/logic/round.ts": text })).toContain(name);
});

test("logic that touches the page, or is a screen, is caught", () => {
  expect(check({ "games/x/src/logic/a.ts": "const w = window.innerWidth;" })).toContain('"window"');
  expect(check({ "games/x/src/logic/a.ts": "localStorage.getItem(k);" })).toContain('"localStorage"');
  expect(check({ "games/x/src/logic/a.tsx": "" })).toContain("only .ts");
});

test("a view that goes around the door of the logic is caught", () => {
  expect(check({ "games/x/src/view/a.ts": 'import { newRound } from "../logic/round";' })).toContain(
    'only from "../logic"',
  );
});

test("a file on no side, a missing side, and shared code that knows a game are caught", () => {
  expect(check({ "games/x/src/helpers.ts": "" })).toContain("every file is on one side");
  expect(checkSides(["games/y/src/index.ts"], () => "").join()).toContain(
    "games/y/src/logic/index.ts is missing",
  );
  expect(
    check({ "packages/world/src/a.ts": 'import { item } from "../../../games/x/src/logic";' }),
  ).toContain("may not import a game");
});

test("a sign that brings more than types is caught, and so is a game without one", () => {
  for (const text of [
    'import { item } from "./logic";',
    'import "./view/game.css";',
    'export { a } from "./logic";',
  ])
    expect(check({ "games/x/src/sign.ts": text })).toContain("nothing but types");
  const { "games/x/src/sign.ts": _, ...bare } = game;
  expect(checkSides(Object.keys(bare), (f) => bare[f]).join()).toContain("games/x/src/sign.ts is missing");
});

test("every way of importing is seen, and comments aren't", () => {
  expect(
    imports(
      'import a from "a";\nimport "b";\nexport * from "c";\nawait import("d");\n// import e from "e";\n/* import "f"; */',
    ),
  ).toEqual(["a", "b", "c", "d"]);
});
