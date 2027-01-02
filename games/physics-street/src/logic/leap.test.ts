import { describe, expect, it } from "vitest";
import pack from "../packs/rounds.json";
import { aimOf, buildsOf, counts, fill, HELPS, heightOf, highest, hintOf, kindOf, land, lastsOf, leaves, marked, offered, PULLS, partsOf, type Step, seenOf, sumOf, type Trip, toldOf, type WorldId, worlds, written } from "./leap"; // biome-ignore format: in a line
import { type Round, round } from "./round";
import { Session } from "./session";

const rounds = pack.items.map((r) => round.parse(r));
const alone = (world: WorldId, mark: number): Trip => ({ world, mark, step: "alone", n: 1 });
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
    expect(line("mars")).toBe("1 : 3/8 = 8 : 3 = 2 2/3");
    expect(line("jupiter")).toBe("1 : 2 1/2 = 1 : 5/2 = 2 : 5 = 2/5");
    expect(line("neptune")).toBe("1 : 1 1/8 = 1 : 9/8 = 8 : 9 = 8/9");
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
    for (const w of worlds) expect(seenOf(alone(w, 1))).toBeGreaterThan(w === "pluto" ? 4 : heightOf(w));
    expect([4, 9, 16].map((m) => seenOf(alone("pluto", m)))).toEqual([5, 10, 16]);
  });
});

const steps: readonly Step[] = ["guess", "one", "share", "alone"];
describe("what is read there", () => {
  it("fits on the screen in every world, at every step", () => {
    for (const world of worlds)
      for (const step of steps)
        for (let k = 1; k <= 16; k++)
          for (const [jumped, came, off] of [
            [false, false, false],
            [false, false, true],
            [true, false, false],
            [false, true, false],
            [true, true, false],
          ]) {
            // biome-ignore format: in a line
            const { title, more } = toldOf(leap, { world, step, mark: Math.min(k, highest(world)), n: k, came, off }, !!jumped); // biome-ignore format: in a line
            expect(`${title}${more}`).not.toMatch(/[{}]|undefined/);
            expect(title.length).toBeLessThan(48);
            expect(more.length).toBeLessThanOrEqual(112);
          }
  });
  it("says how far it was from what one worked out", () => {
    const title = (world: WorldId, step: Step, k: number) => toldOf(leap, { world, step, mark: k, n: k }, true).title; // biome-ignore format: in a line
    expect(title("moon", "one", 6)).toBe("6 מטר, בדיוק כמו בחישוב");
    expect(title("moon", "one", 4)).toBe("הגענו 2 מטר מעל מה שחישבנו");
    expect(title("mars", "share", 2)).toBe("הגענו 1 1/3 מטר מתחת למה שחישבנו");
    expect(title("jupiter", "share", 5)).toBe("2/5 מטר, בדיוק כמו בחישוב");
    expect(title("mars", "alone", 6)).toBe("הגענו 2/3 מטר מעל הסימן");
    expect(title("moon", "alone", 7)).toBe("הגענו מטר אחד מתחת לסימן");
  });
  it("doesn't give the answer away before the jump, and no hint does", () => {
    for (const world of worlds)
      for (const step of steps) {
        const came = written(PULLS[world][1], PULLS[world][0]);
        const trip = { world, step, mark: 1, n: 1 };
        const { points } = kindOf(leap, world);
        const all = [
          toldOf(leap, trip, false),
          toldOf(leap, { ...trip, off: true }, false),
          ...(leap.points ?? []).map((p) => ({ ...p, ...points?.[p.id] })),
          { title: "", more: hintOf(leap, trip) ?? "" },
        ];
        for (const { title, more } of all)
          expect(fill(`${title} ${more}`, trip)).not.toContain(`${came} מטר`);
      }
  });
});

describe("how the sum is built", () => {
  const line = (world: WorldId, step: Step, n: number) => buildsOf({ world, step, n, mark: n }).flat().map((p) => p.text).join(" "); // biome-ignore format: in a line
  it("goes from one part of the pull to all of them", () => {
    expect(line("moon", "one", 4)).toBe("1 : 1/6 = 1 × 4");
    expect(line("mars", "one", 8)).toBe("1 : 1/8 = 1 × 8");
    expect(line("mars", "share", 3)).toBe("1 : 3/8 = 8 : 3");
    expect(line("jupiter", "one", 2)).toBe("1 : 1/2 = 1 × 2");
    expect(line("jupiter", "share", 5)).toBe("1 : 2 1/2 = 2 : 5");
    expect(line("jupiter", "alone", 2)).toBe("1 : 2 1/2 = 2/5");
  });
  it("comes in every world to where the jump comes", () => {
    for (const world of worlds) {
      const [over, under] = PULLS[world];
      const last: Trip = {
        world,
        mark: 1,
        ...(over === 1 ? { step: "one", n: under } : { step: "share", n: over }),
      };
      expect(leaves(last)).toBe(true);
      expect(marked(last)).toBe(true);
      expect(aimOf(last)).toBeCloseTo(heightOf(world));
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
  const trip = (s: Session) => s.state.trip as Trip;
  /** One sets what is asked now, as it is or not, and goes on. */
  const sets = (s: Session, right = true) => {
    const { world, step } = trip(s);
    const [over, under] = PULLS[world];
    if (step === "guess") return s.guess(under > over === right ? "more" : "less");
    const goal = step === "share" ? over : under;
    const now = counts(trip(s)) ? trip(s).n : trip(s).mark;
    s.mark(goal - now);
    if (!right) s.mark(goal > 2 ? -1 : 1);
    s.leap();
  };
  const jump = (s: Session, right = true) => {
    s.act(s.state.round.choices[0]?.act as WorldId);
    while (!leaves(trip(s))) sets(s);
    sets(s, right);
    return trip(s).world;
  };
  it("goes there, guesses, works it out, jumps, and comes back to choose again", () => {
    const s = begin();
    expect(s.state.round.choices).toHaveLength(3);
    expect(s.points).toEqual([]);
    const world = jump(s);
    expect(s.state.show).toMatchObject({ what: "leap", high: heightOf(world) });
    expect([s.state.missed, s.state.done, s.ready]).toEqual([false, true, false]);
    s.shown();
    expect(s.told.title).toContain("בדיוק כמו בחישוב");
    s.next();
    expect([s.state.trip, s.state.opens, s.state.been]).toEqual([null, false, [world]]);
    expect(s.state.round.choices.map((c) => c.act)).not.toContain(world);
  });
  it("doesn't go on from a guess to the wrong side, or from a part that isn't so", () => {
    const s = begin();
    s.act("jupiter");
    sets(s, false);
    expect([trip(s).step, trip(s).guessed, s.state.missed]).toEqual(["guess", "more", true]);
    s.leap();
    expect(s.state.show).toBe(null);
    sets(s);
    expect([trip(s).step, trip(s).n, s.state.missed]).toEqual(["one", 1, false]);
    sets(s, false);
    expect([trip(s).step, trip(s).off]).toEqual(["one", true]);
    sets(s);
    expect([trip(s).step, trip(s).n, s.state.show]).toEqual(["share", 1, null]);
  });
  it("lets one set right after the jump what didn't come out, and stops where it does", () => {
    const s = begin();
    s.act("jupiter");
    sets(s);
    sets(s);
    s.mark(1);
    s.leap();
    expect([s.state.done, s.state.missed]).toEqual([false, true]);
    s.shown();
    expect([trip(s).came, s.state.done]).toEqual([true, false]);
    expect(s.told.title).toBe("הגענו 3/5 מטר מתחת למה שחישבנו");
    s.leap();
    expect(s.state.show).toBe(null);
    s.mark(10);
    expect([trip(s).n, s.state.done, s.state.missed]).toEqual([5, true, false]);
    expect(s.told.title).toBe("2/5 מטר. עכשיו זה מתאים");
  });
  it("is done alone after two that came out, and with help again after one that didn't", () => {
    const s = begin();
    const steps: string[] = [];
    for (const right of [true, true, false]) {
      s.act(s.state.round.choices[0]?.act as WorldId);
      steps.push(trip(s).step);
      while (!leaves(trip(s))) sets(s);
      sets(s, right);
      s.shown();
      s.home();
    }
    expect(steps).toEqual(["guess", "guess", "alone"]);
    expect(s.state.all).toBe(true);
    s.begin("leap");
    s.next();
    s.act(s.state.round.choices[0]?.act as WorldId);
    expect(trip(s).step).toBe("guess");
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
  it("keeps at the sides only what helps at each step, about that world, and all six have their place", () => {
    const s = begin();
    s.act("jupiter");
    const here = () => s.points.map((p) => p.id);
    expect(here()).toEqual(["tug", "arrows", "soil", "flip"]);
    s.point("arrows");
    s.guess("less");
    // What was open goes with the step that it was for.
    expect(s.state.point).toBeNull();
    expect(here()).toEqual(["metre", "share"]);
    s.point("share");
    expect(s.told).toMatchObject({ title: "מה זה 2 1/2?" });
    const ids = (leap.points ?? []).map((p) => p.id);
    expect(new Set(Object.values(HELPS).flat())).toEqual(new Set(ids));
    for (const all of Object.values(HELPS)) expect(all.length).toBeLessThan(5);
    while (!leaves(trip(s))) sets(s);
    sets(s);
    expect(s.points).toEqual([]);
  });
});
