import { describe, expect, it } from "vitest";
import pack from "../packs/rounds.json";
import { fill, heightOf, highest, kindOf, land, lastsOf, offered, PULLS, partsOf, seenOf, sumOf, toldOf, type WorldId, worlds, written } from "./leap"; // biome-ignore format: in a line
import { type Round, round } from "./round";
import { Session } from "./session";

const rounds = pack.items.map((r) => round.parse(r));
const leap = rounds.find((r) => r.id === "leap") as Round;
const by =
  (...all: number[]) =>
  () =>
    all.shift() ?? 0.5;

describe("how high one comes", () => {
  it("is one divided by the pull, as a plain fraction", () => {
    const all = Object.fromEntries(worlds.map((w) => [w, written(PULLS[w][1], PULLS[w][0])]));
    expect(all).toEqual({ moon: "6", pluto: "16", mars: "2 2/3", mercury: "2 2/3", jupiter: "2/5", venus: "1 1/9", uranus: "1 1/8", neptune: "8/9" }); // biome-ignore format: in a line
  });
  it("writes no amount with a point in it", () => {
    for (const w of worlds)
      for (let m = 1; m <= highest(w); m++) expect(written(m, partsOf(w))).toMatch(/^(\d+|\d+\/\d+|\d+ \d+\/\d+)$/); // biome-ignore format: in a line
    expect([written(2, 4), written(3, 3), written(4, 3)]).toEqual(["1/2", "1", "1 1/3"]);
  });
  it("takes as long as it really does", () => {
    // The same speed from the ground, and the pull of the moon: six times as long as here.
    expect(lastsOf("moon") / (2 * Math.sqrt(2 / 9.81))).toBeCloseTo(6);
    expect(lastsOf("moon")).toBeCloseTo(5.42, 1);
    expect(lastsOf("pluto")).toBeGreaterThan(14);
  });
  it("is worked out step by step", () => {
    const line = (w: WorldId) => sumOf(PULLS[w]).flat().map((p) => p.text).join(" "); // biome-ignore format: in a line
    expect(line("moon")).toBe("1 : 1/6 = 1 × 6 = 6");
    expect(line("mars")).toBe("1 : 3/8 = 8/3 = 2 2/3");
    expect(line("jupiter")).toBe("1 : 2 1/2 = 1 : 5/2 = 2/5");
    expect(line("neptune")).toBe("1 : 1 1/8 = 1 : 9/8 = 8/9");
  });
});

describe("what is made up", () => {
  it("begins with one of each level, and goes on with where one wasn't", () => {
    for (let i = 0; i < 60; i++) {
      const been: WorldId[] = [];
      for (let n = 0; n < 8; n++) {
        const three = offered(been, Math.random);
        expect(new Set(three).size).toBe(3);
        if (n < 6) expect(three.some((w) => been.includes(w))).toBe(false);
        if (!n) expect(three).toContain("jupiter");
        if (n < 3) expect(three.some((w) => ["venus", "uranus", "neptune"].includes(w))).toBe(false);
        been.push(three.find((w) => !been.includes(w) && (w !== "jupiter" || n > 4)) ?? (three.find((w) => !been.includes(w)) as WorldId)); // biome-ignore format: in a line
      }
      expect(new Set(been).size).toBe(8);
    }
  });
  it("never begins with the mark where it belongs, and can always be brought there", () => {
    for (const w of worlds)
      for (let c = 0; c < 1; c += 0.05) {
        const { mark } = land(w, () => c);
        expect(mark).not.toBe(PULLS[w][1]);
        expect(mark).toBeGreaterThan(0);
        expect(highest(w)).toBeGreaterThanOrEqual(PULLS[w][1]);
      }
    expect(highest("pluto")).toBe(16);
  });
  it("doesn't tell by the length of the ruler where one comes to", () => {
    for (const w of worlds) expect(seenOf(w, 1)).toBeGreaterThan(w === "pluto" ? 4 : heightOf(w));
    expect([seenOf("pluto", 4), seenOf("pluto", 9), seenOf("pluto", 16)]).toEqual([5, 10, 16]);
  });
});

describe("what is read there", () => {
  it("fits on the screen in every world, for every mark", () => {
    for (const w of worlds)
      for (let mark = 1; mark <= highest(w); mark++)
        for (const jumped of [false, true]) {
          const { title, more } = toldOf(leap, { world: w, mark }, jumped);
          expect(`${title}${more}`).not.toMatch(/[{}]|undefined/);
          expect(title.length).toBeLessThan(48);
          expect(more.length).toBeLessThanOrEqual(110);
        }
  });
  it("says how far the mark was", () => {
    const title = (world: WorldId, mark: number) => toldOf(leap, { world, mark }, true).title;
    expect(title("moon", 6)).toBe("6 מטר, בדיוק בסימן");
    expect(title("mars", 6)).toBe("כמעט! הגענו 2/3 מטר מעל הסימן");
    expect(title("moon", 7)).toBe("כמעט! הגענו מטר אחד מתחת לסימן");
    expect(title("pluto", 3)).toBe("הגענו ל-16 מטר, הרבה מעל הסימן");
  });
  it("doesn't give the answer away before the jump", () => {
    for (const world of worlds) {
      const came = written(PULLS[world][1], PULLS[world][0]);
      const trip = { world, mark: 1 };
      const { points } = kindOf(leap, world);
      const all = [
        toldOf(leap, trip, false),
        ...(leap.points ?? []).map((p) => ({ ...p, ...points?.[p.id] })),
        { title: "", more: kindOf(leap, world).hint ?? leap.hint ?? "" },
      ];
      for (const { title, more } of all) expect(fill(`${title} ${more}`, trip)).not.toContain(`${came} מטר`);
    }
  });
});

describe("a round beside the ruler", () => {
  const begin = (...chance: number[]) => {
    const s = new Session({ rounds, onFinish() {}, onMoment() {}, chance: by(...chance) });
    s.begin("leap");
    s.next();
    return s;
  };
  const jump = (s: Session, right = true) => {
    s.act(s.state.round.choices[0]?.act as WorldId);
    const { world, mark } = s.state.trip as NonNullable<typeof s.state.trip>;
    s.mark(PULLS[world][1] - mark + (right ? 0 : mark > 1 && PULLS[world][1] > 1 ? -1 : 1));
    s.leap();
    return world;
  };
  it("goes there, sets the mark, jumps, and comes back to choose again", () => {
    const s = begin();
    expect(s.state.round.choices).toHaveLength(3);
    expect(s.points).toEqual([]);
    const world = jump(s);
    expect(s.state.show).toMatchObject({ what: "leap", high: heightOf(world) });
    expect([s.state.missed, s.state.done, s.ready]).toEqual([false, true, false]);
    s.shown();
    expect(s.told.title).toContain("בדיוק בסימן");
    s.next();
    expect([s.state.trip, s.state.opens, s.state.been]).toEqual([null, false, [world]]);
    expect(s.state.round.choices.map((c) => c.act)).not.toContain(world);
  });
  it("ends with all of them together, and then goes on up the street", () => {
    const s = begin();
    for (let i = 0; i < 3; i++) {
      jump(s);
      s.shown();
      s.next();
    }
    expect([s.state.all, s.state.trip]).toEqual([true, null]);
    expect(s.told.title).toBe(leap.ends?.all.title);
    s.next();
    expect(s.state.round.id).toBe("layer");
  });
  it("shows what the fraction means after two marks that were wrong, and not any more after two that were right", () => {
    const s = begin();
    const opens: unknown[] = [];
    for (const right of [false, false, true, true, true]) {
      s.act(s.state.round.choices[0]?.act as WorldId);
      opens.push(s.state.point);
      s.home();
      expect(s.state.trip).toBeNull();
      jump(s, right);
      s.shown();
      if (s.state.been.length > 2) s.begin("leap");
      else s.next();
      if (s.state.opens) s.next();
    }
    expect(opens).toEqual([null, null, "share", "share", null]);
  });
  it("keeps where one was for the next time", () => {
    const s = begin();
    const world = jump(s);
    s.shown();
    s.next();
    expect(s.begun).toMatchObject({ round: "leap", worlds: [world] });
    const again = new Session({ rounds, onFinish() {}, onMoment() {}, saved: JSON.parse(JSON.stringify(s.begun)) }); // biome-ignore format: in a line
    expect(again.state.round.id).toBe("leap");
    expect(again.state.round.choices.map((c) => c.act)).not.toContain(world);
  });
  it("opens the six points only where one is asked, each about that world", () => {
    const s = begin();
    s.act("jupiter");
    expect(s.points.map((p) => p.id)).toEqual(["tug", "arrows", "soil", "metre", "flip", "share"]);
    s.point("share");
    expect(s.told).toMatchObject({ title: "מה זה 2 1/2?" });
    s.leap();
    expect(s.points).toEqual([]);
  });
});
