import { describe, expect, it } from "vitest";
import { type Exercise, STAGES, TOP } from "./exercise";
import { hints } from "./help";
import { alike, KINDS, make } from "./make";
import { MEETS, SEEN, signsOf, WORDS } from "./meets";
import { LADDER } from "./stages";

const SEEDS = 60;
const every = STAGES.flatMap((stage) =>
  Object.entries(KINDS[stage]).flatMap(([kind, { from }]) =>
    Array.from({ length: TOP + 1 - from }, (_, i) => from + i).flatMap((level) =>
      Array.from({ length: SEEDS }, (_, seed) => make(stage, kind, level, seed)),
    ),
  ),
);
const said = (e: Exercise) => [
  e.ask,
  e.because,
  ...e.how,
  ...hints(e),
  ...e.choices.flatMap((c) => [c.name, c.tells]),
];
const at = (id: (typeof STAGES)[number]) => STAGES.indexOf(id);

describe("for a child who never met electricity", () => {
  it("nothing is on the wall before it was shown by itself", () => {
    for (const e of every) {
      const met = new Set([
        ...SEEN,
        ...STAGES.slice(0, at(e.stage) + 1).flatMap((s) => MEETS[s].flatMap((m) => m.sign ?? [])),
      ]);
      for (const b of [...e.boards, ...e.choices.flatMap((c) => c.board ?? [])])
        for (const s of signsOf(b)) expect(met.has(s), `${s} in ${e.id}`).toBe(true);
    }
  });
  it("no word is used before the stage that tells what it is", () => {
    for (const e of every)
      for (const line of said(e))
        for (const [word, from] of WORDS)
          if (at(from) > at(e.stage)) expect(line, `${e.id}: ${line}`).not.toMatch(word);
    for (const s of LADDER)
      for (const line of [
        s.makes,
        s.why,
        ...MEETS[s.id].map((m) => m.says),
        ...s.points.flatMap((p) => [p.asks, p.says]),
      ])
        for (const [word, from] of WORDS)
          if (at(from) > at(s.id)) expect(line, `${s.id}: ${line}`).not.toMatch(word);
  });
  it("a few new things at a time, in few words", () => {
    for (const s of STAGES) {
      expect(MEETS[s].length).toBeGreaterThan(0);
      expect(MEETS[s].length).toBeLessThanOrEqual(4);
      for (const m of MEETS[s]) expect(m.says.length, m.says).toBeLessThanOrEqual(80);
    }
  });
  it("the first step asks for whole numbers only", () => {
    for (const e of every.filter((x) => x.level === 0))
      for (const line of [e.ask, e.because, ...e.choices.map((c) => c.name)])
        if (e.kind !== "third") expect(line, `${e.id}: ${line}`).not.toMatch(/[½¼¾⅓⅔]/);
  });
});
describe("hints", () => {
  it("say where to look and go one step, and never say the answer", () => {
    for (const e of every) {
      const own = e.choices.find((c) => c.id === e.answer)?.name ?? "";
      const lines = hints(e);
      expect(new Set(lines).size).toBe(2);
      for (const h of lines) {
        expect(h.length, h).toBeLessThanOrEqual(95);
        expect(h, e.id).not.toMatch(/undefined|null/);
        // A letter alone may be named as a place to begin from, so only whole names are looked for.
        if (own.length > 1) expect(h.includes(own), `${e.id}: ${h}`).toBe(false);
      }
    }
  });
  it("the circuit that is solved together is another one, with another answer", () => {
    for (const e of every.filter((_, i) => i % 11 === 0)) {
      const o = alike(e);
      expect(o.choices.find((c) => c.id === o.answer)?.name).not.toBe(
        e.choices.find((c) => c.id === e.answer)?.name,
      );
    }
  });
});
