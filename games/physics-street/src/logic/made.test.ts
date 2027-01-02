import { describe, expect, test } from "vitest";
import game from "../index";
import { solves } from "./fall";
import { type Ride, ride, rolls, Session, told } from "./index";
import { type Id, onRails, type Round } from "./round";

const rounds = game.packs[0]?.items ?? [];
const the = (id: string) => rounds.find((r) => r.id === id) as Round;
/** The same numbers again for the same beginning. */
const dice = (from: number) => {
  let n = from;
  return () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
};
/** Every ride that can come out, as good as. */
const every = (id: Id) => {
  const all = new Map<string, Ride>();
  const chance = dice(7);
  for (let i = 0; i < 600; i++) {
    const it = ride(id, chance);
    all.set(JSON.stringify(it), it);
  }
  return [...all.values()];
};
const begin = (seed: number) =>
  new Session({ rounds, onFinish() {}, onMoment() {}, now: () => 0, chance: dice(seed) });
/** The cart, to its end, and what one met there. */
const visit = (s: Session) => {
  const met: { id: Id; said: string; ride?: Ride }[] = [];
  s.visit("puff");
  while (s.state.visits) {
    const { round, ride } = s.state;
    if (s.state.opens) s.next();
    met.push({ id: round.id, said: `${round.title} ${round.more}`, ride });
    s.act(round.choices.find((c) => solves(round.id, c.act, ride))?.act ?? "still");
    s.shown();
    s.next();
  }
  return met;
};

describe("the rounds of the cart are made on the spot", () => {
  test("many of them can come out", () => {
    expect(onRails.map((id) => every(id).length)).toEqual([4, 4, 24, 4]);
  });
  test.each(onRails)("whatever comes out of %s, all that is said fits it", (id) => {
    for (const it of every(id)) {
      const r = told(the(id), it);
      const which = `${id} ${JSON.stringify(it)}`;
      const right = r.choices.filter((c) => solves(id, c.act, it));
      expect(right, which).toHaveLength(1);
      for (const { act } of r.choices)
        if (act !== right[0]?.act) expect(r.tells[act], `${which} ${act}`).toBeTruthy();
      // Nothing is left to be filled in, no line is too long, and no word is wider than its circle.
      expect(JSON.stringify(r), which).not.toMatch(/[{]\w+[}]/);
      for (const c of r.choices) expect(c.word.length, which).toBeLessThanOrEqual(12);
      for (const p of r.points ?? [])
        expect(`${p.title} ${p.more} ${r.hint}`, `${which} ${p.id}`).not.toContain(right[0]?.word);
      // One sees on the rails who got further, or that it is the same.
      if (!it.before) continue;
      const [was, now] = [rolls(it.before).far, rolls(it.now).far];
      if (id === "wall") expect(now).toBe(was);
      else expect(Math.abs(now - was), which).toBeGreaterThan(0.2);
      for (const far of [was, now]) {
        expect(far, which).toBeGreaterThan(0.2);
        expect(far, which).toBeLessThan(1.15);
      }
    }
  });
  test("the cart goes to the other side of its mouth", () => {
    for (const it of every("puff")) {
      expect(solves("puff", it.mouth === "left" ? "right" : "left", it)).toBe(true);
      expect(told(the("puff"), it).more).toContain(it.mouth === "left" ? "שמאלה" : "ימינה");
    }
  });
  test("the numbers of the stones are those that lie in it", () => {
    for (const it of every("stones")) {
      const r = told(the("stones"), it);
      for (const n of [it.before?.stones, it.now.stones]) if (n) expect(r.more).toContain(`${n}`);
    }
  });
  test("where it goes comes first, then the wall and one of the others, in any order", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed < 60; seed++) orders.add(visit(begin(seed * 97)).map((m) => m.id).join()); // biome-ignore format: in a line
    expect([...orders].sort()).toEqual([
      "puff,size,wall",
      "puff,stones,wall",
      "puff,wall,size",
      "puff,wall,stones",
    ]);
  });
  test("who comes again meets other ones each time", () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = begin(seed * 131);
      const [once, again] = [visit(s), visit(s)];
      for (const a of once) {
        const b = again.find((m) => m.id === a.id);
        if (b) expect(b.ride, `${seed} ${a.id}`).not.toEqual(a.ride);
      }
    }
  });
  test("each of them can be chosen, also one that isn't there this time", () => {
    for (let seed = 1; seed < 20; seed++)
      for (const id of onRails) {
        const s = begin(seed);
        s.begin(id);
        expect(s.state.round.id).toBe(id);
      }
  });
  test("a ride stays as it is while one does it, and after it", () => {
    const s = begin(5);
    s.begin("stones");
    const { ride: it } = s.state;
    s.point("mass");
    s.act("together");
    s.shown();
    expect(s.state.ride).toBe(it);
  });
});
