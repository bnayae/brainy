import { describe, expect, test, vi } from "vitest";
import pack from "../packs/first-winds.json";
import {
  type Boat,
  best,
  courseTo,
  farOf,
  NEAR,
  offOf,
  type Round,
  ropeOf,
  round,
  Session,
  shows,
  soFar,
  wayOf,
  windAt,
} from ".";
import { ropesFor } from "./pilot";
import { drives, push, sail, settles } from "./wind";

const rounds = pack.items.map((i) => round.parse(i)) as Round[];
const by = (id: string) => rounds.findIndex((r) => r.id === id);
const open = (more = {}) => new Session({ rounds, onFinish: vi.fn(), onMoment: vi.fn(), ...more });
const boat: Boat = { x: 0, z: 0, turn: -50, speed: 0, spin: 0, does: "sails", since: 0, side: 1 };
const run = (b: Boat, jib: number, main: number, seconds: number, from = 0) => {
  let it = b;
  for (let i = 0; i < seconds * 20; i++) it = sail(it, { jib, main }, from, 0.05);
  return it;
};
/** Whoever sails as the helm would, but by their own hands. */
function sails(s: Session, most = 150) {
  for (let t = 0; t < most && !s.state.done; t += 0.05) {
    const { jib, main } = ropesFor(s.boat, s.course, s.wind);
    s.hold("jib", jib);
    s.hold("main", main);
    s.tick(0.05);
  }
}
function reach(s: Session) {
  s.go();
  if (s.state.phase === "plans") {
    s.mark({ x: 17, z: -16 });
    s.go();
  }
}

describe("the wind", () => {
  test("drives a boat fastest from the side, more slowly from behind, and never straight at it", () => {
    const [close, side, behind] = [50, 90, 180].map((a) => best(a).speed) as [number, number, number];
    expect(side).toBeGreaterThan(close);
    expect(side).toBeGreaterThan(behind);
    // From behind one is never as fast as the wind.
    expect(behind).toBeLessThan(5);
    expect(settles(0, 12)).toBe(0);
  });
  test("wants the sails further out the further it comes from behind", () => {
    const booms = [45, 90, 120, 180].map((a) => best(a).boom);
    expect(booms).toEqual([...booms].sort((a, b) => a - b));
    expect(booms[0]).toBeLessThan(25);
    expect(booms[3]).toBeGreaterThan(80);
  });
  test("only shakes a sail that is too loose", () => {
    expect(push(60, 1, 80).shakes).toBe(1);
    expect(push(60, 1, 24).shakes).toBe(0);
  });
  test("turns in a storm, slowly, and comes back to where it began", () => {
    const r = {
      wind: 0,
      shifts: [
        { at: 10, wind: 30 },
        { at: 20, wind: 0 },
      ],
    };
    expect([0, 9.9, 12, 14, 19, 24, 27].map((t) => Math.round(windAt(r, t)))).toEqual([
      0, 0, 15, 30, 30, 0, 0,
    ]);
    for (const it of rounds)
      for (let t = 0; t < 150; t += 0.1)
        expect(Math.abs(windAt(it, t + 0.1) - windAt(it, t))).toBeLessThan(3);
  });
});

describe("two ropes", () => {
  const rope = ropeOf(best(50).boom);
  test("even ones hold the course", () => {
    const b = run(boat, rope, rope, 15);
    expect(Math.abs(b.turn + 50)).toBeLessThan(3);
    expect(b.speed).toBeGreaterThan(1.5);
  });
  test("the one behind turns the bow up to the wind, and the one in front away from it", () => {
    const b = run(boat, rope, rope, 5);
    expect(offOf(run(b, 0.3, 1, 0.9).turn, 0)).toBeLessThan(45);
    expect(offOf(run(b, 1, 0.3, 0.9).turn, 0)).toBeGreaterThan(55);
    // And the same from the other side.
    const c = run({ ...boat, turn: 50, side: -1 }, rope, rope, 5);
    expect(offOf(run(c, 0.3, 1, 0.9).turn, 0)).toBeGreaterThan(-45);
    expect(offOf(run(c, 1, 0.3, 0.9).turn, 0)).toBeLessThan(-55);
  });
  test("with speed the bow goes through the wind, and without it the boat stands, but never for long", () => {
    const fast = run(boat, rope, rope, 8);
    expect(offOf(run(fast, 0.2, 1, 5).turn, 0)).toBeLessThan(0);
    const slow = run({ ...boat, turn: -NEAR + 4, speed: 0.2 }, rope, rope, 1);
    expect(slow.does).toBe("stuck");
    expect(run(slow, rope, rope, 8).does).toBe("sails");
  });
});

describe("a round", () => {
  test("each can be sailed, also the last one, and the helm knows the way", () => {
    for (const r of rounds) {
      const way = wayOf(r);
      expect(way.came, r.id).toBe(true);
      expect(way.seconds, r.id).toBeLessThan(75);
    }
  });
  test("a guess is asked of the boat: one of the sails is best, and not every way leads anywhere", () => {
    const right = (id: string) =>
      rounds[by(id)]?.guess.choices
        .filter((c) => shows(rounds[by(id)] as Round, c.id)?.right)
        .map((c) => c.id);
    expect(right("behind")).toEqual(["free"]);
    expect(right("beside")).toEqual(["half"]);
    expect(right("close")).toEqual(["close", "aside"]);
    expect(right("one-turn")).toEqual(["left", "right"]);
    expect(right("strait")).toEqual(["wide"]);
    expect(right("storm")).toEqual(["left", "right"]);
  });
  test("a wrong guess costs nothing, and one may guess again or go on", () => {
    const s = open();
    s.guess("tight");
    expect(s.state.shown?.right).toBe(false);
    s.guess("free");
    expect(s.state.shown?.right).toBe(true);
    s.go();
    expect([s.state.phase, s.state.misses]).toEqual(["sails", 0]);
  });
  test("where one plans, both parts of the way have to be ones that a boat can sail", () => {
    const s = open();
    s.begin(by("one-turn"));
    s.go();
    expect(s.state.phase).toBe("plans");
    s.mark({ x: 3, z: -16 });
    expect(s.state.legs).toEqual([false, false]);
    s.go();
    expect(s.state.phase).toBe("plans");
    s.mark({ x: 20, z: -12 });
    expect(s.state.legs).toEqual([true, true]);
    s.go();
    expect(s.state.phase).toBe("sails");
  });
  test("whoever stands in the wind is told so, and it is over once the boat sails again", () => {
    const s = open();
    s.begin(by("close"));
    s.go();
    for (let i = 0; i < 400 && s.state.missed !== "stuck"; i++) {
      s.hold("jib", 0);
      s.hold("main", 1);
      s.tick(0.05);
    }
    expect(s.state.missed).toBe("stuck");
    expect(s.told).toMatch(/נעצרנו/);
    s.hint();
    expect(s.told).toBe(s.state.round.hints.stuck);
    sails(s);
    expect(s.state.done).toBe(true);
  });
  test("whoever leaves the sea is brought back to where the round begins", () => {
    const s = open();
    s.begin(by("beside"));
    s.go();
    for (let i = 0; i < 2000 && s.state.phase === "sails"; i++) {
      s.hold("jib", 0.9);
      s.hold("main", 0.2);
      s.tick(0.05);
    }
    expect([s.state.phase, s.state.missed]).toEqual(["carried", "carried"]);
    for (let i = 0; i < 60; i++) s.tick(0.05);
    expect(s.state.phase).toBe("sails");
    expect(farOf(s.boat, s.state.round.start)).toBeLessThan(1);
  });
  test("while something is explained the boat waits", () => {
    const s = open();
    s.go();
    for (let i = 0; i < 40; i++) s.tick(0.05);
    const { x, z } = s.boat;
    s.point("wind");
    for (let i = 0; i < 40; i++) s.tick(0.05);
    expect([s.boat.x, s.boat.z]).toEqual([x, z]);
    s.point("wind");
    s.tick(0.05);
    expect(s.boat.z).toBeLessThan(z);
  });
});

test("hands that are slow and not exact get there as well", () => {
  for (const r of rounds) {
    const s = open();
    s.begin(rounds.indexOf(r));
    reach(s);
    for (let i = 0; i < 4000 && !s.state.done; i++) {
      // Twice a second, and only to one of ten places.
      if (i % 10 === 0) {
        const { jib, main } = ropesFor(s.boat, s.course, s.wind);
        s.hold("jib", Math.round(jib * 10) / 10);
        s.hold("main", Math.round(main * 10) / 10);
      }
      s.tick(0.05);
    }
    expect(s.state.done, r.id).toBe(true);
  }
});

describe("what one can do", () => {
  test("all of it by one's own hands brings every rank, one after the other", () => {
    const [onRank, onFinish] = [vi.fn(), vi.fn()];
    const s = open({ onRank, onFinish });
    for (const r of rounds) {
      reach(s);
      sails(s);
      expect(s.state.done, r.id).toBe(true);
      if (r !== rounds.at(-1)) s.next();
    }
    expect(onRank.mock.calls.flat()).toEqual(["apprentice", "argonaut", "tamer", "legend"]);
    expect(onFinish).toHaveBeenCalledWith(expect.objectContaining({ total: rounds.length }));
  });
  test("the helm gets there too, without a rank, and whoever takes a rope has it back", () => {
    const onRank = vi.fn();
    const s = open({ onRank });
    for (let i = 0; i < 2; i++) {
      s.go();
      s.helm(true);
      for (let k = 0; k < 3000 && !s.state.done; k++) s.tick(0.05);
      expect(s.state.done).toBe(true);
      s.next();
    }
    expect(onRank).not.toHaveBeenCalled();
    s.go();
    s.helm(true);
    s.pull("main", 0.1);
    expect(s.state.auto).toBe(false);
  });
  test("what was sailed comes back the next time, and what is strange does no harm", () => {
    const s = open();
    reach(s);
    sails(s);
    expect(s.begun).toEqual({ round: "beside", own: ["behind"] });
    const again = open({ saved: s.begun });
    expect(again.state.round.id).toBe("beside");
    reach(again);
    sails(again);
    expect(again.state.ranks).toEqual(["apprentice"]);
    for (const saved of [null, 7, "x", { round: 3, own: "behind" }, { round: "gone" }])
      expect(open({ saved }).state.at).toBe(0);
  });
});
test("the helm holds a course that the wind allows", () => {
  for (let turn = -180; turn < 180; turn += 20) {
    const course = courseTo({ ...boat, turn, side: offOf(turn, 0) >= 0 ? 1 : -1 }, { x: 0, z: -40 }, 0);
    expect(Math.abs(offOf(course, 0))).toBeGreaterThan(NEAR + 8);
  }
});

test("a guess that the boat tries is never told as a mistake", () => {
  const s = open();
  s.guess("tight");
  expect(soFar(s.state)).toEqual({ wrong: 0, right: 0, over: false, at: s.state.round.id });
});

describe("the wind and the push are one", () => {
  test("as much as the sail is pushed one way, the wind is pushed the other way", () => {
    for (const off of [45, 60, 90, 120, 180])
      for (const boom of [12, 40, 70, 88]) {
        const p = push(off, 1.5, boom);
        if (p.shakes > 0.9) continue;
        // The same direction, and always the same share of it: one can't be drawn without the other.
        expect(p.wind.on * p.aside).toBeCloseTo(p.wind.aside * p.on, 6);
        expect(Math.sign(p.wind.on)).toBe(Math.sign(p.on));
      }
  });
  test("across the wind it goes to the stern, from behind it is only slowed, and a loose sail leaves it alone", () => {
    const at = (off: number) => push(off, best(off).speed, best(off).boom);
    expect(at(90).wind.on).toBeGreaterThan(0.45);
    expect(at(180).wind.on).toBeGreaterThan(0.25);
    expect(at(180).wind.on).toBeLessThan(0.75);
    for (const loose of [push(0, 0, 40), push(45, 0, 88)]) {
      expect(Math.abs(loose.wind.on)).toBeLessThan(0.06);
      expect(drives(loose, loose)).toBe(0);
    }
    expect(drives(at(90), at(90))).toBeGreaterThan(drives(at(180), at(180)));
  });
});

describe("the questions at the side", () => {
  const s = open();
  const ask = s.rounds.flatMap((r) => r.points).flatMap((p) => p.asks);
  test("none of them tells which answer is right", () => {
    expect(ask.length).toBeGreaterThan(3);
    for (const { asks, choices, right } of ask) {
      expect(asks).not.toContain((choices.find((c) => c.id === right) as { name: string }).name);
      for (const c of choices) if (c.id !== right) expect(c.says, c.says).toMatch(/\?/);
    }
  });
  test("one may answer again until it is understood, and nothing counts as a mistake", () => {
    const onMoment = vi.fn();
    const g = open({ onMoment, saved: { round: "beside", own: [] } });
    g.point("pushes");
    g.answer("back");
    expect(g.answered).toBe(false);
    g.answer("on");
    expect(g.answered).toBe(true);
    g.onward();
    expect(g.asks?.in).toBe("balloon");
    expect(onMoment).not.toHaveBeenCalled();
    g.answer("left");
    expect(onMoment).toHaveBeenCalledWith("pushes");
    g.onward();
    expect(g.state.point).toBeNull();
    expect(g.state.misses).toBe(0);
  });
});
