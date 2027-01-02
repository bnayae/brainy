import { describe, expect, it } from "vitest";
import texts from "../packs/worlds.json" with { type: "json" };
import { example } from "./example";
import { PULLS, sumOf, worlds } from "./leap";

describe("the example beside the ruler", () => {
  it("is never the world that one is asked about, and never says its answer", () => {
    for (const w of worlds)
      for (let c = 0; c < 1; c += 0.05) {
        const { pages } = example(texts, w, () => c);
        const shown = pages.find((p) => p.sum)?.sum;
        expect(shown).toBeDefined();
        expect(shown).not.toEqual(sumOf(PULLS[w]));
        expect(shown?.at(-1)?.at(-1)?.text).not.toBe(sumOf(PULLS[w]).at(-1)?.at(-1)?.text);
        for (const { say } of pages) {
          expect(say).not.toMatch(/[{}]/);
          expect(say.length).toBeLessThanOrEqual(110);
        }
      }
  });
  it("is as hard as what is asked, and changes", () => {
    const pulls = (w?: (typeof worlds)[number]) =>
      new Set([0.1, 0.4, 0.6, 0.9].map((c) => example(texts, w, () => c).pages[1]?.shares?.join("/")));
    expect(pulls()).toEqual(new Set(["1/2", "1/3", "1/4", "1/5"]));
    expect(pulls("mars").size).toBe(4);
    for (const p of pulls("jupiter")) {
      const [over = 0, under = 0] = (p ?? "").split("/").map(Number);
      expect(over).toBeGreaterThan(under);
    }
  });
});
