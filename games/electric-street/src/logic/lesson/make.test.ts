import { describe, expect, it } from "vitest";
import { SHORT, say, solve } from "../circuits";
import { all, amps, DARK, LETTERS, type Leaf, leaves, run, swap, wired } from "./board";
import { type Exercise, STAGES, TOP } from "./exercise";
import { again, alike, face, KINDS, kindsOf, make, picture } from "./make";

const SEEDS = 150;
const each = STAGES.flatMap((stage) =>
  Object.entries(KINDS[stage]).flatMap(([kind, { from }]) =>
    Array.from({ length: TOP + 1 - from }, (_, i) => ({ stage, kind, level: from + i })),
  ),
);
const num = (e: Exercise) => Number(e.answer);
const board = (e: Exercise) => e.boards[0] as Exercise["boards"][number];
const without = (e: Exercise, id: string, kind: "wire" | "block" = "block") =>
  run(swap(board(e), { [id]: (p) => ({ id: p.id, kind }) as Leaf }));
const best = (e: Exercise, of: (b: Exercise["boards"][number]) => number) => {
  const v = e.boards.map(of);
  return LETTERS[v.indexOf(Math.max(...v))];
};
const force = (b: Exercise["boards"][number]) =>
  b.cells.reduce((s, c) => s + (c.kind === "cell" ? (c.turned ? -c.volts : c.volts) : 0), 0);

/** What the answer has to be, found another way than the one that made it. */
const PROOF: Record<string, (e: Exercise) => void> = {
  "loop:path": (e) => {
    const on = amps(run(board(e)), "lamp") > DARK;
    expect(on).toBe(e.answer === "lights");
    if (!on) expect(amps(without(e, `p${e.answer}`, "wire"), "lamp")).toBeGreaterThan(DARK);
  },
  "loop:material": (e) => {
    const lets = e.choices.filter((c) => c.board && amps(run(c.board), "lamp") > DARK).map((c) => c.id);
    const odd = e.ask.includes("חוץ מאחד");
    expect(lets.length).toBe(odd ? e.choices.length - 1 : 1);
    expect(lets.includes(e.answer)).toBe(!odd);
  },
  "loop:switches": (e) => {
    const shut = (...ids: string[]) =>
      amps(
        run(
          swap(
            board(e),
            Object.fromEntries(ids.map((id) => [id, (p: Leaf) => ({ ...p, shut: true }) as Leaf])),
          ),
        ),
        "lamp",
      ) > DARK;
    if (e.level === 1) expect(shut("א") && shut("ב")).toBe(e.answer === "one");
    else if (e.ask.includes("לעולם"))
      expect(shut(...["א", "ב", "ג"].filter((m) => m !== e.answer))).toBe(false);
    else expect(shut(e.answer)).toBe(true);
  },
  "source:way": (e) => {
    const p = force(board(e));
    expect(e.answer).toBe(p > 0 ? "ab" : p < 0 ? "ba" : "none");
  },
  "source:turn": (e) => {
    if (e.level === 2) {
      const back = board(e).cells.filter((c) => c.turned).length;
      return expect(num(e)).toBe(Math.min(back, board(e).cells.length - back));
    }
    const after = e.choices.map((c) => Math.abs(force(c.board as Exercise["boards"][number])));
    expect(e.choices[after.indexOf(Math.max(...after))]?.id).toBe(e.answer);
  },
  "same:other": (e) => {
    const first = all(board(e)).find((p) => p.id === "first");
    expect(say(num(e))).toBe(first?.name);
  },
  "same:broken": (e) => {
    const shown = leaves(board(e).load).filter((p) => p.as === "meter");
    const odd = shown.filter((m) => shown.filter((o) => o.name === m.name).length === 1);
    expect(odd.map((m) => m.mark)).toEqual([e.answer]);
  },
  "volts:sum": (e) => expect(num(e)).toBe(force(board(e))),
  "volts:fits": (e) => {
    const wants = Number(e.ask.match(/\d+/)?.[0]);
    expect(force(board(e)) + 3 * num(e)).toBe(wants);
  },
  "volts:bright": (e) => {
    const p = e.boards.map((b) => Math.abs(force(b)));
    const want = e.ask.includes("חלש") ? Math.min(...p) : Math.max(...p);
    expect(LETTERS[p.indexOf(want)]).toBe(e.answer);
  },
  "ohms:wire": (e) => {
    const w = e.boards.map((b) => leaves(b.load).find((p) => p.as === "thin") as Leaf);
    const hard = w.map((p) => ((p.long ?? 0) / (p.strands ?? 1)) * (p.name === "ברזל" ? 6 : 1));
    expect(e.answer).toBe(new Set(hard).size === 1 ? "even" : LETTERS[hard.indexOf(Math.min(...hard))]);
  },
  "ohms:change": (e) => {
    const now = amps(run(board(e)), "lamp");
    const way = (b?: Exercise["boards"][number]) =>
      b ? Math.sign(Math.round((amps(run(b), "lamp") - now) * 1e6)) : 9;
    const want = e.ask.includes("לא ישפיע") ? 0 : e.ask.includes("יחזק") ? 1 : -1;
    expect(e.choices.filter((c) => way(c.board) === want).map((c) => c.id)).toEqual([e.answer]);
  },
  "ways:out": (e) => {
    const gone = e.ask.match(/נורה (.)/)?.[1] as string;
    const s = without(e, gone);
    const lit = leaves(board(e).load).filter((p) => p.id !== gone && amps(s, p.id) > DARK);
    expect(lit.length).toBe(num(e));
  },
  "ways:strong": (e) => {
    const s = run(board(e));
    const w = leaves(board(e).load).map((p) => ({
      id: p.id,
      w: amps(s, p.id) * Math.abs(s.volts[p.id] ?? 0),
    }));
    const most = Math.max(...w.map((x) => x.w));
    const top = w.filter((x) => most - x.w < 1e-6).map((x) => x.id);
    expect(top).toEqual(e.answer === "even" ? w.map((x) => x.id) : [e.answer]);
  },
  "ways:join": (e) => {
    const s = run(board(e));
    const odd = leaves(board(e).load).find((p) => p.name === "?");
    expect(amps(s, odd?.id ?? "")).toBeCloseTo(num(e), 6);
    const parts = leaves(board(e).load).filter((p) => p.as === "meter" && p.id !== "main");
    expect(parts.reduce((a, p) => a + amps(s, p.id), 0)).toBeCloseTo(amps(s, "main"), 6);
  },
  "law:third": (e) => {
    const s = run(board(e));
    const [v, i] = [force(board(e)), amps(s, "cell0")];
    expect(e.ask.includes("כמה זרם") ? i : e.ask.includes("כמה אוהם") ? v / i : v).toBeCloseTo(num(e), 6);
  },
  "law:guard": (e) => {
    const l = leaves(board(e).load).find((p) => p.kind === "lamp") as Leaf & { ohms: number; good: number };
    expect(force(board(e)) / (l.ohms + num(e))).toBeCloseTo(l.good, 6);
  },
  "power:adds": (e) => {
    const [before, after] = [run(board(e)), run(e.after as Exercise["boards"][number])];
    const v = force(board(e));
    const given = (s: typeof after) => Math.abs(s.amps.cell0 ?? 0);
    // Whatever is asked: on each lamp the push stays, and the cells give more.
    expect(Math.abs(after.volts.lamp ?? 0)).toBeCloseTo(Math.abs(before.volts.lamp ?? 0), 2);
    expect(given(after)).toBeGreaterThan(given(before));
    if (e.answer === "volts") return;
    const one = v * amps(after, "lamp");
    if (e.ask.includes("עד ")) {
      const most = Number(e.ask.match(/\d+/)?.[0]);
      expect(one * num(e)).toBeLessThanOrEqual(most + 0.01);
      expect(one * (num(e) + 1)).toBeGreaterThan(most);
    } else
      expect(given(after) * (e.ask.includes("ואט") || e.ask.includes("ההספק") ? v : 1)).toBeCloseTo(
        num(e),
        1,
      );
  },
  "power:rate": (e) => {
    const s = run(board(e));
    expect(Math.abs((s.amps.cell0 ?? 0) * force(board(e)))).toBeCloseTo(num(e), 4);
  },
  "power:more": (e) =>
    expect(best(e, (b) => force(b) ** 2 / (leaves(b.load)[0] as Leaf & { ohms: number }).ohms)).toBe(
      e.answer,
    ),
  "power:energy": (e) => {
    if (e.boards.length === 1) {
      const [p, s] = [...e.ask.replace(/(ואט|ג'ול) אחד/, "1").matchAll(/\d+/g)].map(Number) as [
        number,
        number,
      ];
      expect(p * s).toBe(num(e));
      expect(Math.abs((run(board(e)).amps.cell0 ?? 0) * force(board(e)))).toBeCloseTo(p, 4);
    } else {
      const n = [...e.ask.replace(/ואט אחד|שעה אחת/g, "1").matchAll(/\d+/g)].map(Number);
      const uses = [0, 1, 2].map((i) => (n[i * 2] as number) * (n[i * 2 + 1] as number));
      expect(LETTERS[uses.indexOf(Math.max(...uses))]).toBe(e.answer);
    }
  },
  "fuse:bypass": (e) => {
    expect(run(board(e)).short).toBe(false);
    const short = e.choices.filter((c) => c.board && solve(wired(c.board)).short).map((c) => c.id);
    expect(short).toEqual([e.answer]);
  },
  "fuse:size": (e) => {
    const i = amps(run(board(e)), "fuse");
    const fits = e.choices.map((c) => Number(c.id)).filter((s) => s > i);
    expect(Math.min(...fits)).toBe(num(e));
  },
  "fuse:place": (e) => {
    const at = leaves(board(e).load).find((p) => p.mark === e.answer) as Leaf;
    const lamps = leaves(board(e).load).filter((p) => p.kind === "lamp");
    for (const l of lamps) expect(amps(without(e, l.id, "wire"), at.id)).toBeGreaterThan(SHORT);
  },
};

describe.each(each)("$stage / $kind / level $level", ({ stage, kind, level }) => {
  const many = Array.from({ length: SEEDS }, (_, seed) => make(stage, kind, level, seed));
  it("always has one right answer, that the circuit itself gives", () => {
    for (const e of many) {
      const ids = e.choices.map((c) => c.id);
      expect(
        ids.filter((id) => id === e.answer),
        e.id,
      ).toHaveLength(1);
      expect(new Set(ids).size, e.id).toBe(ids.length);
      expect(new Set(e.choices.map((c) => c.name)).size, e.id).toBe(ids.length);
      expect(ids.length, e.id).toBeGreaterThan(1);
      const proof = PROOF[`${stage}:${kind}`];
      if (!proof) throw new Error(`no proof for ${stage}:${kind}`);
      proof(e);
    }
  });
  it("speaks in whole words, short enough for a phone", () => {
    for (const e of many) {
      const said = [e.ask, e.because, ...e.how, ...e.choices.flatMap((c) => [c.name, c.tells])];
      for (const s of said) {
        expect(s, e.id).not.toMatch(/null|undefined|NaN|Infinity|\[object|—|–|\.\d{3}/);
        expect(s.trim().length, `${e.id}: ${s}`).toBeGreaterThan(0);
        expect(s.length, `${e.id}: ${s}`).toBeLessThanOrEqual(110);
      }
    }
  });
  it("is another one almost every time, and the same again from its name", () => {
    // At the first steps there are only a few things to see, and the same circuit is laid in other ways.
    expect(new Set(many.map(face)).size).toBeGreaterThanOrEqual([3, 6, 12][level] as number);
    expect(new Set(many.map(picture)).size).toBeGreaterThan(18);
    expect(again((many[7] as Exercise).id)).toEqual(many[7]);
  });
  it("doesn't put the answer always in the same place", () => {
    const at = many.map((e) => e.choices.findIndex((c) => c.id === e.answer));
    const most = Math.max(...[0, 1, 2, 3, 4].map((i) => at.filter((a) => a === i).length));
    expect(most / many.length).toBeLessThan(0.8);
  });
  it("helps with another circuit, that isn't harder", () => {
    for (const e of many.slice(0, 40)) {
      const other = alike(e);
      expect(face(other)).not.toBe(face(e));
      expect(other.kind).toBe(e.kind);
      expect(other.level).toBeLessThanOrEqual(e.level);
      const name = (x: Exercise) => x.choices.find((c) => c.id === x.answer)?.name;
      expect(name(other), e.id).not.toBe(name(e));
    }
  });
});
it("every kind is asked at some level, and there is enough to choose from", () => {
  for (const s of STAGES) expect(kindsOf(s, TOP).length).toBeGreaterThan(1);
});
