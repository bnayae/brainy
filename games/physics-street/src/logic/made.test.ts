import { describe, expect, test } from "vitest";
import game from "../index";
import { shows, solves } from "./fall";
import { flies, type Made, make, onBoard, onRails, rolls, Session, slips, stops, told } from "./index";
import type { Id, Round } from "./round";

const rounds = game.packs[0]?.items ?? [];
const the = (id: string) => rounds.find((r) => r.id === id) as Round;
/** All of those that are made up. */
const fresh: readonly Id[] = ["first", "twins", "next", "around", "float", "same", ...onBoard, ...onRails];
/** The same numbers again for the same beginning. */
const dice = (from: number) => {
  let n = from;
  return () => {
    n = (n * 16807 + 11) % 2147483647;
    return n / 2147483647;
  };
};
/** Every one that can come out, as good as. */
const every = (id: Id) => {
  const all = new Map<string, Made>();
  const chance = dice(7);
  for (let i = 0; i < 900; i++) {
    const it = make(id, chance) as Made;
    all.set(JSON.stringify(it), it);
  }
  return [...all.values()];
};
const begin = (seed: number, more = {}) =>
  new Session({ rounds, onFinish() {}, onMoment() {}, now: () => 0, chance: dice(seed), ...more });
const answer = ({ state }: Session) =>
  state.round.choices.find((c) => solves(state.round.id, c.act, state))?.act ?? "still";
/** One after the other with the right answers, until `to`, and what one met. */
const walk = (s: Session, to: (s: Session) => boolean) => {
  const met: { id: Id; made: Made }[] = [];
  for (let i = 0; i < 30 && !to(s); i++) {
    if (s.state.opens) s.next();
    const { round, ride, board, wet, tree, throws, offers } = s.state;
    met.push({ id: round.id, made: { ride, board, wet, tree, throws, offers } });
    s.act(answer(s));
    for (let j = 0; j < 60 && !s.state.show; j++) s.turn(1);
    s.shown();
    s.next();
  }
  return met;
};
/** The cart, to its end. */
const visit = (s: Session) => {
  s.visit("puff");
  return walk(s, () => !s.state.visits);
};
const ids = (met: { id: Id }[]) => met.map((m) => m.id).join();

describe("the rounds are made on the spot", () => {
  test("many of them can come out", () => {
    expect(onRails.map((id) => every(id).length)).toEqual([4, 4, 24, 4]);
    for (const id of fresh) expect(every(id).length, id).toBeGreaterThan(2);
  });
  test.each(fresh)("whatever comes out of %s, all that is said fits it", (id) => {
    for (const it of every(id)) {
      const r = told(the(id), it);
      const which = `${id} ${JSON.stringify(it)}`;
      const right = r.choices.filter((c) => solves(id, c.act, it));
      expect(right, which).toHaveLength(1);
      expect(r.choices.length, which).toBeLessThanOrEqual(3);
      for (const { act } of r.choices)
        if (act !== right[0]?.act) expect(r.tells[act], `${which} ${act}`).toBeTruthy();
      // Nothing is left to be filled in, no line is too long, and no word is wider than its circle.
      expect(JSON.stringify(r), which).not.toMatch(/[{]\w+[}]/);
      for (const c of r.choices) expect(c.word.length, which).toBeLessThanOrEqual(12);
      if (!it.ride) continue;
      for (const p of r.points ?? [])
        expect(`${p.title} ${p.more} ${r.hint}`, `${which} ${p.id}`).not.toContain(right[0]?.word);
      // One sees on the rails who got further, or that it is the same.
      const { before, now } = it.ride;
      if (!before) continue;
      const [far, second] = [rolls(before).far, rolls(now).far];
      if (id === "wall") expect(second).toBe(far);
      else expect(Math.abs(second - far), which).toBeGreaterThan(0.2);
      for (const f of [far, second]) {
        expect(f, which).toBeGreaterThan(0.2);
        expect(f, which).toBeLessThan(1.15);
      }
    }
  });
  test("the cart goes to the other side of its mouth", () => {
    for (const it of every("puff")) {
      const left = it.ride?.mouth === "left";
      expect(solves("puff", left ? "right" : "left", it)).toBe(true);
      expect(told(the("puff"), it).more).toContain(left ? "שמאלה" : "ימינה");
    }
  });
  test("the numbers of the stones are those that lie in it", () => {
    for (const it of every("stones"))
      for (const n of [it.ride?.before?.stones, it.ride?.now.stones])
        if (n) expect(told(the("stones"), it).more).toContain(`${n}`);
  });
  test("at the board the other surface is the answer when the other question is asked", () => {
    const right = (id: Id, ask: string) =>
      every(id)
        .filter((it) => it.board?.ask === ask)
        .map((it) => told(the(id), it).choices.find((c) => solves(id, c.act, it))?.act);
    expect([...new Set(right("layer", "most"))]).toEqual(["rubber"]);
    expect([...new Set(right("layer", "least"))]).toEqual(["ice"]);
    expect([...new Set(right("grain", "most"))]).toEqual(["coarse"]);
    expect([...new Set(right("grain", "least"))]).toEqual(["smooth"]);
  });
  test("what slides goes on where the board is a little lower, and stops where it is almost flat", () => {
    for (const it of every("start")) {
      const { on, to = 0 } = it.board ?? { on: "wood" };
      expect(to).toBeLessThan(slips(on) - 3);
      expect(Math.abs(to - stops(on))).toBeGreaterThan(3);
      expect(told(the("start"), it).more).toContain(to > stops(on) ? "קצת" : "כמעט עד הסוף");
    }
  });
  test("at the dare each of the others is too early or too late, and one sees by how much", () => {
    for (const it of every("dare")) {
      const on = it.board?.on ?? "wood";
      const r = told(the("dare"), it);
      for (const { act } of r.choices) {
        if (act === on) continue;
        const held = slips(act as typeof on);
        expect(Math.abs(held - slips(on))).toBeGreaterThan(5);
        expect(r.tells[act]).toContain(held > slips(on) ? "מאוחר מדי" : "מוקדם מדי");
      }
    }
  });
  test("the numbers of a fall grow by the same each time, and the circles hold what follows from them", () => {
    for (const it of every("next")) {
      const u = it.tree?.unit ?? 0;
      const r = told(the("next"), it);
      expect(r.more).toContain(`${u}, ואז ${3 * u}, ואז ${5 * u}`);
      expect(r.choices.find((c) => solves("next", c.act, it))?.word).toBe(`${7 * u}`);
    }
  });
  test("around the earth one is too slow, one goes around and one leaves, and it is thrown as it is written", () => {
    for (const it of every("around"))
      for (const { act, word } of told(the("around"), it).choices) {
        expect(shows("around", act, it)).toEqual({ what: "throw", speed: Number(word) });
        expect(flies(Number(word))).toBe({ 5: "lands", 8: "circles", 12: "leaves" }[act as "5"]);
      }
  });
  test("where it goes comes first, then the wall and one of the others, in any order", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed < 60; seed++) orders.add(ids(visit(begin(seed * 97))));
    expect([...orders].sort()).toEqual([
      "puff,size,wall",
      "puff,stones,wall",
      "puff,wall,size",
      "puff,wall,stones",
    ]);
  });
  test("the board begins with what it is made of and ends with the dare, and the rest is in any order", () => {
    const orders = new Set<string>();
    for (let seed = 1; seed < 200; seed++) {
      const s = begin(seed * 31);
      s.begin("layer");
      orders.add(ids(walk(s, () => !onBoard.includes(s.state.round.id))));
    }
    expect(orders.size).toBe(24);
    for (const o of orders) {
      expect(o).toMatch(/^layer,.*,dare$/);
      expect(o.split(",").sort()).toEqual([...onBoard].sort());
    }
  });
  test("who comes again meets other ones each time", () => {
    for (let seed = 1; seed < 40; seed++) {
      const s = begin(seed * 131);
      const [once, again] = [visit(s), visit(s)];
      for (const a of once) {
        const b = again.find((m) => m.id === a.id);
        if (b) expect(b.made, `${seed} ${a.id}`).not.toEqual(a.made);
      }
      for (const id of fresh) {
        const [a, b] = [0, 1].map(() => {
          s.begin(id);
          const { ride, board, wet, tree, throws, offers } = s.state;
          return { ride, board, wet, tree, throws, offers };
        });
        expect(b, `${seed} ${id}`).not.toEqual(a);
      }
    }
  });
  test("each of them can be chosen, also one that isn't there this time", () => {
    for (let seed = 1; seed < 20; seed++)
      for (const id of fresh) {
        const s = begin(seed);
        s.begin(id);
        expect(s.state.round.id).toBe(id);
      }
  });
  test("whoever comes back another day does none of them twice, and misses none", () => {
    for (let seed = 1; seed < 60; seed++) {
      const s = begin(seed * 7);
      s.begin("layer");
      const before = walk(s, () => s.state.round.id === "start");
      const back = begin(seed * 13, { saved: s.begun });
      const after = walk(back, () => back.state.round.id === "around");
      const all = [...before, ...after].map((m) => m.id);
      expect(new Set(all).size, all.join()).toBe(all.length);
      for (const id of onBoard) expect(all).toContain(id);
    }
  });
  test("a round stays as it is while one does it, and after it", () => {
    const s = begin(5);
    s.begin("stones");
    const { ride: it } = s.state;
    s.point("mass");
    s.act("together");
    s.shown();
    expect(s.state.ride).toBe(it);
    s.begin("around");
    expect(s.state.ride).toBeUndefined();
  });
});
