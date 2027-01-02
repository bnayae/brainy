import { statSync } from "node:fs";
import { join } from "node:path";
import { expect, it, vi } from "vitest";
import said from "../../../../packages/world/assets/race/voices.json";
import pack from "../packs/pairs.json";

vi.mock("@brainy/world/street", () => ({}));
const { callersFor, clear } = await import("./voice");

it("has somebody who says every pair clearly, whoever runs", () => {
  for (const runs of ["decoder", ...said.who.map((w) => w.character)])
    for (const { id } of pack.items)
      expect(
        callersFor(runs).some((c) => clear(c, id)),
        `${id} without ${runs}`,
      ).toBe(true);
});
it("finds every recording inside the file, one behind the other", () => {
  let at = 0;
  for (const { clips } of said.who)
    for (const [what, [from, to, seconds]] of Object.entries(clips) as [string, number[]][]) {
      expect(from, what).toBe(at);
      at = to as number;
      expect(seconds, what).toBeGreaterThan(0.4);
    }
  expect(at).toBe(
    statSync(join(import.meta.dirname, "../../../../packages/world/assets/race/voices.mp3")).size,
  );
});
it("says both words of a pair slowly, or none of them: otherwise it would tell which one it is", () => {
  for (const { clips, character } of said.who)
    for (const { words, id } of pack.items)
      if (clear(character, id))
        expect(new Set(words.map((w) => `slow-${w.word}` in clips)).size, `${character} ${id}`).toBe(1);
});
