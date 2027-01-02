// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import game from "../index";
import type { Script } from ".";

const scripts = game.packs[0]?.items as Script[];
/** Every line of it, whatever it is for. */
const lines = (of: unknown): string[] =>
  typeof of === "string" ? [of] : typeof of === "object" && of ? Object.values(of).flatMap(lines) : [];

test("what is filled in while one plays is something that is known there", () => {
  const known = [
    ..."base extra all and total size guess made count name right n sets parts set added same sum".split(" "),
  ];
  for (const s of scripts)
    for (const line of lines(s.words))
      for (const [, name] of line.matchAll(/\{(\w*)\}?/g))
        expect([line, known]).toEqual([line, expect.arrayContaining([name])]);
});

test("a material is named only in its script, so that a new one never says a word of another", () => {
  const names = scripts.flatMap(({ words }) => [words.base.name, words.extra.name]);
  for (const side of ["view", "logic"]) {
    const at = join(import.meta.dirname, "..", side);
    for (const file of readdirSync(at)) {
      // The cards tell of Talos, who is always of bronze, whatever is made at the bench.
      if (/\.test\.|\.css$|^(cards|talos)\.ts$/.test(file)) continue;
      const code = readFileSync(join(at, file), "utf8");
      for (const name of names) expect([file, name, code.includes(name)]).toEqual([file, name, false]);
    }
  }
});
