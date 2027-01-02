import { expect, test } from "vitest";
import { tooEarly } from "./opening";

const at = "/home/someone/brainy";
const chunk = (moduleIds: string[], ...imports: string[]) => ({
  moduleIds: moduleIds.map((id) => `${at}/${id}`),
  imports,
});
const app = {
  "index.js": chunk(["apps/web/src/main.tsx", "games/bronze-forge/src/sign.ts"]),
  "Town.js": chunk(["apps/web/src/Town.tsx"], "index.js", "town.js"),
  "town.js": chunk(["packages/world/src/town/town.ts"], "index.js"),
  "Game.js": chunk(["games/bronze-forge/src/packs/bronze.json"], "index.js", "schemas.js"),
  "schemas.js": chunk(["node_modules/zod/v4/core/schemas.js"]),
};

test("a game may have only its sign in the opening", () => {
  expect(tooEarly(app)).toEqual([]);
});

test("the texts of a game and what checks them are found in the opening, also behind the first place", () => {
  const first = {
    ...app,
    "index.js": chunk(["apps/web/src/main.tsx", "games/rain/src/packs/rounds.json?raw"]),
  };
  expect(tooEarly(first)).toEqual(["games/rain/src/packs/rounds.json (index.js)"]);
  const street = { ...app, "town.js": chunk(["packages/world/src/town/town.ts"], "Game.js") };
  expect(tooEarly(street)).toEqual([
    "games/bronze-forge/src/packs/bronze.json (Game.js)",
    "node_modules/zod/v4/core/schemas.js (schemas.js)",
  ]);
});

test("a build without the opening isn't taken for a good one", () => {
  expect(() => tooEarly({ "index.js": chunk(["apps/web/src/main.tsx"]) })).toThrow(/Town/);
});
