import { describe, expect, test, vi } from "vitest";
import {
  another,
  ask,
  clipsOf,
  counted,
  type Form,
  first,
  fits,
  forms,
  issue,
  known,
  line,
  means,
  PAGES,
  photos,
  simpler,
  stories,
  verb,
} from "./news";
import table from "./news.json" with { type: "json" };
import { plain } from "./spots";
import { files, recordingOf } from "./voice";

const FIRST = ["is", "did", "every"] as const;
/** All that a child may have learned already, in any order. */
const mays = [0, 1, 2, 3, 4, 5, 6, 7].map((n) =>
  known((of) => Number((of === "thrice" && n & 1) || (of === "bell" && n & 2) || (of === "done" && n & 4))),
);

describe("the newspaper of the street", () => {
  test("begins with three ways to say when, and each station adds its own", () => {
    expect(mays[0]).toEqual(FIRST);
    expect(mays[7]).toEqual(forms);
    expect(new Set(mays.map((m) => m.join())).size).toBe(8);
  });
  test("only one of the choices is true of its picture, in every one that there is", () => {
    let seen = 0;
    for (const may of mays)
      for (const story of stories(may))
        for (let n = 0; n < 12; n++) {
          const { choices, right, text, yesterday } = ask(story, may, { knows: () => n % 2 > 0 });
          const true_ = choices.filter((f) => fits(f, photos[story.form], yesterday));
          expect(true_, `${story.id}: ${choices}`).toEqual([story.form]);
          expect(choices[right]).toBe(story.form);
          expect(choices).toHaveLength(3);
          // And nobody has to choose between two that are written the same.
          expect(new Set(choices.map((form) => verb({ ...story, form }))).size).toBe(3);
          expect(text).toContain("{_}");
          expect(text.includes("yesterday")).toBe(yesterday);
          expect(text.includes("every day")).toBe(story.form === "every");
          seen++;
        }
    expect(seen).toBeGreaterThan(5000);
  });
  test("a cake that is gone doesn't ask whether they ate it or have eaten it, unless it says yesterday", () => {
    expect(fits("did", photos.has)).toBe(true);
    expect(fits("has", photos.did)).toBe(true);
    expect(fits("has", photos.did, true)).toBe(false);
  });
  test("every sentence is whole, has a voice and its Hebrew, and its picture is there", () => {
    for (const story of stories()) {
      const { text, clip } = line(story);
      const said = plain(text);
      expect(said).toMatch(/^(She|He|They|It) [a-z ]+\.$/);
      expect(said.replace(/ {2}/g, " ")).toContain(verb(story));
      const file = recordingOf("en", clip);
      expect(files, clip).toHaveProperty(`en-${file}`);
      expect(means(story)).toMatch(/^[א-ת ,-]+$/);
      const rows = table[story.turn] as unknown as Record<string, [number, number, number, ...number[][]]>;
      const [, wide, high, ...three] = rows[story.who] as [number, number, number, ...number[][]];
      expect(three).toHaveLength(3);
      for (const [left = -1, up = -1, right = 0, low = 0] of three) {
        // Most of its height is the thing itself, so that no sheet is nearly empty.
        expect((low - up) / high, said).toBeGreaterThan(0.8);
        expect(Math.min(left, up)).toBeGreaterThanOrEqual(0);
        expect(right).toBeLessThanOrEqual(wide);
        expect(low).toBeLessThanOrEqual(high);
      }
    }
    const say = (form: Form, who: "she" | "they" = "they") => plain(line({ turn: "eat", who, form }).text);
    expect(forms.map((f) => say(f))).toEqual([
      "They are eating the cake now.",
      "They ate the cake yesterday.",
      "They eat the cake every day.",
      "They have eaten the cake.",
      "They were eating the cake when the bell rang.",
      "They are going to eat the cake.",
    ]);
    expect(new Set(clipsOf(stories(), forms)).size).toBe(6 * 3 * 6 + 5);
    expect(say("every", "she")).toBe("She eats the cake every day.");
    expect(say("has", "she")).toBe("She has eaten the cake.");
  });
  test("each one is another, with four things, and what one knows least comes first", () => {
    for (const may of mays) {
      const all = new Set<string>();
      for (let n = 0; n < 60; n++) {
        const pages = issue(may, { count: (f) => (f === "is" ? 5 : 0) });
        expect(pages).toHaveLength(PAGES);
        expect(new Set(pages.map((p) => p.turn)).size).toBe(PAGES);
        pages.forEach((p, i) => {
          expect(may).toContain(p.form);
          expect(p.form).not.toBe(pages[i + 1]?.form);
        });
        if (may.length > PAGES) expect(pages.map((p) => p.form)).not.toContain("is");
        else expect(new Set(pages.map((p) => p.form)).size).toBe(Math.min(PAGES, may.length));
        all.add(pages.map((p) => p.id + p.who).join());
      }
      expect(all.size).toBeGreaterThan(50);
    }
    for (let n = 0; n < 60; n++)
      expect(issue(["is", "did", "every"], { count: () => 0, last: "is-eat" })[0]?.id).not.toBe("is-eat");
  });
  test("an easier one is told in a way that is learned sooner", () => {
    for (let n = 0; n < 60; n++) {
      const all = issue(forms, { count: () => 0 });
      all.forEach((now, on) => {
        const easy = simpler(now, all);
        if (now.form === "is") expect(easy).toBeNull();
        else expect(forms.indexOf((easy as { form: Form }).form)).toBeLessThan(forms.indexOf(now.form));
        expect(another(all, on, forms, n)).toBeDefined();
      });
    }
  });
  test("its number goes up on the device, and how it began is remembered", () => {
    const kept = new Map<string, string>();
    vi.stubGlobal("localStorage", {
      getItem: (k: string) => kept.get(k) ?? null,
      setItem: (k: string, v: string) => kept.set(k, v),
    });
    expect(first("en")).toBe("");
    expect([counted("en", "is-eat"), counted("en", "did-open")]).toEqual([1, 2]);
    expect(first("en")).toBe("did-open");
    vi.unstubAllGlobals();
  });
});
