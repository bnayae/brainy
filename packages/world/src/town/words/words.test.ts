import { readdirSync, readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import type { Box3 } from "three";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { shapesOf } from "./models";
import { choose, chosen, english, languages, times, type Word } from "./pack";
import places from "./places.json" with { type: "json" };
import { CHOICES, fresh, Known, LONG, played, Round, shelfOf, Turns } from "./rounds";
import { askOf, clipOf, Telling, WAYS } from "./story";
import clips from "./voice.json" with { type: "json" };

const held = new Map<string, string>();
beforeEach(() => {
  held.clear();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => held.get(k) ?? null,
    setItem: (k: string, v: string) => held.set(k, v),
  });
});
const { words } = english;
const word = (id: string) => words.find((w) => w.id === id) as Word;
/** Every time another order of the pictures, and the same in every run. */
const dice = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return seed / 2147483647;
};
/** Plays a round. `wrong`: the words that are missed the first time. */
function play(round: Round, wrong: readonly string[] = []) {
  const asked: string[] = [];
  const missed = new Set<string>();
  for (let i = 0; i < 40; i++) {
    const { word: now, choices } = round.asked;
    asked.push(now.id);
    expect(choices).toHaveLength(CHOICES);
    expect(new Set(choices).size).toBe(CHOICES);
    expect(choices).toContain(now);
    for (const c of choices) expect(now.never ?? []).not.toContain(c.id);
    if (wrong.includes(now.id) && !missed.has(now.id)) {
      missed.add(now.id);
      const other = choices.find((c) => c !== now) as Word;
      expect(round.pick(other)).toBe(false);
      expect(round.missed).toEqual([other.id]);
    }
    expect(round.pick(now)).toBe(true);
    if (round.over) return asked;
    round.next();
  }
  throw new Error("the round has no end");
}

describe("a round at the stall", () => {
  test("has six words, one after another, and ends", () => {
    for (let seed = 1; seed < 60; seed++) {
      const asked = play(new Round(words, new Known("en"), dice(seed)));
      expect(asked).toHaveLength(LONG);
      expect(new Set(asked).size).toBe(LONG);
      held.clear();
    }
  });
  test("asks again for what was missed, and never for the same word twice in a row", () => {
    for (const wrong of [["apple"], ["hat", "tree"], words.map((w) => w.id)])
      for (let seed = 1; seed < 30; seed++) {
        held.clear();
        const asked = play(new Round(words, new Known("en"), dice(seed)), wrong);
        for (const id of wrong) if (asked.includes(id)) expect(asked.filter((a) => a === id)).toHaveLength(2);
        expect(asked.some((id, i) => id === asked[i + 1])).toBe(false);
      }
  });
  test("opens with another word each time, and goes on to those that weren't met yet", () => {
    const first: string[] = [];
    const met = new Set<string>();
    for (let seed = 1; seed < 40; seed++) {
      const asked = play(new Round(words, new Known("en"), dice(seed * 7919)));
      first.push(asked[0] as string);
      for (const id of asked) met.add(id);
      if (seed === 2) expect(met.size).toBe(words.length);
    }
    expect(first.some((id, i) => id === first[i + 1])).toBe(false);
    expect(new Set(first).size).toBeGreaterThan(words.length * 0.7);
  });
  test("keeps the steps of what stands on something else, and opens differently in each of them", () => {
    const opens: string[] = [];
    for (let seed = 1; seed < 30; seed++) {
      const round = new Turns(english.changes, new Known("en", "sounds"), dice(seed * 7919));
      expect(round.now.step).toBe(0);
      expect(round.now.id).not.toBe(opens.at(-1));
      opens.push(round.now.id);
    }
    const scene = new Turns(english.scenes, new Known("en", "press"), dice(5)).now;
    expect(scene.time).toBe("now");
    for (let seed = 1; seed < 20; seed++) {
      const [a, b] = [1, 2].map((n) => fresh(english.stories, "x", dice(seed * n * 7919))[0]);
      expect(a).not.toBe(b);
    }
  });
  test("puts two words that only sound alike beside each other only once both are known", () => {
    let before = "{}";
    const meets = () =>
      Array.from({ length: 40 }, (_, seed) => {
        held.set("brainy.words.en", before);
        const round = new Round(
          [word("pine"), ...words.filter((w) => w.id !== "pine")],
          new Known("en"),
          dice((seed + 1) * 7919),
        );
        for (let i = 1; i < LONG && round.now.id !== "pine"; i++) {
          round.pick(round.now);
          round.next();
        }
        if (round.now.id !== "pine") return null;
        return round.asked.choices.some((c) => c.id === "pin");
      }).filter((m) => m !== null);
    expect(meets().some(Boolean)).toBe(false);
    before = JSON.stringify(Object.fromEntries(words.map((w) => [w.id, 2])));
    expect(meets().every(Boolean)).toBe(true);
  });
  test("goes on without a place to keep what is known, or with something broken in it", () => {
    held.set("brainy.words.en", "{oops");
    expect(play(new Round(words, new Known("en"), dice(5)))).toHaveLength(LONG);
    vi.stubGlobal("localStorage", undefined);
    expect(play(new Round(words, new Known("en"), dice(5)))).toHaveLength(LONG);
  });
});

describe("the languages", () => {
  test("only English can be chosen for now, and it is remembered on the device", () => {
    expect(languages.filter((l) => l.pack).map((l) => l.id)).toEqual(["en"]);
    expect(chosen()).toBeNull();
    choose(languages[0]);
    expect(chosen()?.id).toBe("en");
    // A language that isn't open can't have been chosen.
    held.set("brainy.language", "he");
    expect(chosen()).toBeNull();
  });
  test("every word has its own model, its meaning, and a voice that says it and asks for it", () => {
    expect(new Set([...words, ...english.things].map((w) => String(w.at))).size).toBe(16);
    const assets = "packages/world/assets/words";
    const all = english.shelves.flatMap((s) => s.words);
    expect(new Set(all.map((w) => w.id)).size).toBe(all.length);
    const voices = clips as unknown as Record<string, Record<string, [number, number]>>;
    for (const shelf of english.shelves) {
      const packed = gunzipSync(readFileSync(`${assets}/${shelf.id}.bin`));
      const shapes = shapesOf(new Uint8Array(packed).buffer);
      expect([...shapes.keys()].sort()).toEqual(shelf.words.map((w) => w.id).sort());
      for (const [id, shape] of shapes) {
        const { min, max } = shape.boundingBox as Box3;
        expect(Math.max(max.x - min.x, max.y - min.y, max.z - min.z), id).toBeCloseTo(1, 1);
        // Small enough for three of them, their ink and a street in one picture.
        expect((shape.index?.count ?? 0) / 3, id).toBeLessThan(2000);
      }
      for (const w of shelf.words) {
        expect(w.means).toMatch(/^[א-ת' ]+$/);
        expect(w.ask.toLowerCase()).toContain(w.word);
        for (const clip of [w.id, `${w.id}-ask`]) {
          const [from = 0, to = 0] = voices.en?.[clip] ?? voices[`en-${shelf.id}`]?.[clip] ?? [];
          expect(to - from, clip).toBeGreaterThan(0.5);
          expect(to - from, clip).toBeLessThan(2.2);
        }
        for (const other of w.never ?? []) {
          // Neither of the two is asked for beside the other.
          const it = shelf.words.find((x) => x.id === other);
          expect(it?.never, `${w.id} and ${other}`).toContain(w.id);
        }
        for (const other of w.close ?? []) expect(shelf.words.map((x) => x.id)).toContain(other);
      }
    }
    for (const said of Object.values(voices)) {
      // One clip ends before the next one begins, or one would hear a bit of it.
      const one = Object.values(said).sort((a, b) => a[0] - b[0]);
      one.forEach(([, to], i) => {
        expect(to).toBeLessThanOrEqual(one[i + 1]?.[0] ?? 99);
      });
    }
    expect(voices.en?.hello).toBeDefined();
    for (const file of readdirSync(assets).filter((f) => f.endsWith(".mp3")))
      expect(readFileSync(`${assets}/${file}`).length, file).toBeLessThan(200_000);
  });
  test("the next shelf opens once one knows a little of the one before, and a round isn't from the same one twice", () => {
    const { shelves } = english;
    const at = (known: Known, last: string | null, seed: number) =>
      shelfOf(shelves, known, dice(seed), last).id;
    const known = new Known("en");
    expect(at(known, null, 1)).toBe("first");
    expect(at(known, "first", 2)).toBe("first");
    for (const w of shelves[0]?.words.slice(0, LONG) ?? []) known.tell(w.id, true);
    for (let seed = 1; seed < 20; seed++) expect(at(known, "first", seed * 7919)).toBe("food");
    for (const w of shelves[1]?.words.slice(0, LONG) ?? []) known.tell(w.id, true);
    const seen = new Set(Array.from({ length: 30 }, (_, i) => at(known, "food", (i + 1) * 7919)));
    expect([...seen].sort()).toEqual(["animals", "first"]);
    // What is known whole comes back only when there is nothing new.
    for (const w of shelves[0]?.words ?? []) for (let i = 0; i < 2; i++) known.tell(w.id, true);
    for (let seed = 1; seed < 20; seed++) expect(at(known, "food", seed * 7919)).toBe("animals");
    played(shelves[2] as (typeof shelves)[number], known);
    expect(shelfOf(shelves, known, dice(3)).id).toBe("food");
  });
  test("on the letter stones one letter makes the other word, and no other letter does", () => {
    const all = [...words, ...english.things];
    const { changes } = english;
    for (const { from, to, at, letters } of changes) {
      const [a, b] = [from, to].map((id) => all.find((w) => w.id === id)?.word ?? "");
      const made = letters.map((l) => `${a?.slice(0, at)}${l}${a?.slice(at + 1)}`);
      expect(made[0]).toBe(b);
      expect(new Set(made).size).toBe(3);
      expect(made).not.toContain(a);
    }
    const round = new Turns(changes, new Known("en", "sounds"));
    const asked = [round.now.id];
    round.miss("x");
    for (round.hit(); !round.over; round.hit()) asked.push(round.next().id);
    expect(asked.filter((id) => id === asked[0])).toHaveLength(2);
    expect(new Set(asked).size).toBe(LONG);
    // What one learns there is another thing than what one learns at the stall.
    expect([...held.keys()].filter((k) => !k.startsWith("brainy.sounds.en"))).toEqual([]);
  });
  test("the press has a picture, a sentence and a voice for every time of every verb", () => {
    const { deeds, scenes, seen } = english;
    expect(scenes).toHaveLength(deeds.length * times.length);
    expect(new Set(scenes.map((s) => s.id)).size).toBe(scenes.length);
    for (const { id, deed, time } of scenes) {
      const { forms } = deeds.find((d) => d.id === deed) ?? { forms: null };
      expect(new Set(Object.values(forms ?? {})).size).toBe(3);
      expect((clips.en as Record<string, number[]>)[id], id).toBeDefined();
      expect(seen(forms?.[time] ?? "", time, deed)).toMatch(/[א-ת]/);
    }
  });
  test("every story comes to its end on every way, and one always knows where it may go", () => {
    const all = [...words, ...english.things].map((w) => w.id);
    const said = clips["en-stories"] as Record<string, number[]>;
    for (const story of english.stories) {
      const walked = new Set<string>();
      const go = (been: readonly string[]) => {
        const t = new Telling(story, () => 0);
        for (const b of been) t.go(b);
        expect([...t.been], been.join(" ")).toEqual(been);
        for (const s of t.part.sees) expect(all).toContain(s);
        expect(said[clipOf(story, t.at)], clipOf(story, t.at)).toBeDefined();
        if (t.at) walked.add(t.at);
        if (t.over) {
          t.ask();
          expect([...t.ways].sort()).toEqual([story.ask.right, story.ask.wrong].sort());
          return;
        }
        // Only whoever was everywhere else has nothing left to choose from.
        const left = Object.keys(story.parts).length - been.length;
        expect(t.ways.length, been.join(" ")).toBe(Math.min(WAYS, left));
        for (const way of t.ways) {
          expect(all).toContain(way);
          go([...been, way]);
        }
      };
      go([]);
      expect([...walked].sort()).toEqual(Object.keys(story.parts).sort());
      expect(said[askOf(story)]).toBeDefined();
      // What one is asked in the end was said, and one can find it out only from the story.
      expect(story.ask.why).toMatch(/[א-ת]/);
      for (const { says, means } of [story.start, ...Object.values(story.parts)]) {
        expect(says.length, says).toBeLessThan(42);
        expect(means).toMatch(/^[א-ת ?!.,:]+$/);
      }
    }
  });
  test("everything that is written in the street has its place, and no place stays empty", () => {
    const spots = Object.values(places).flat() as { id: string; at?: number[] }[];
    const open = spots.filter((p) => p.at).map((p) => p.id);
    expect(new Set(open).size).toBe(open.length);
    expect(Object.keys(english.street).sort()).toEqual([...open].sort());
  });
});
