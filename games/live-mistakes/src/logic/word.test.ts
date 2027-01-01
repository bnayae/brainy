import { describe, expect, test } from "vitest";
import game from "../index";
import { at, ends, keyStage, keyTime, long, real, same, slowly, stageAt, track, type Word } from "./index";

const pairs = game.packs[0]?.items ?? [];
const words: Word[] = pairs.flatMap((p) => [p.want, p.got]);

test("five pairs, and in each one only one sound is another", () => {
  expect(pairs).toHaveLength(5);
  for (const { want, got } of pairs) {
    const rest = (w: Word) => w.id.slice(0, w.hot[0]) + w.id.slice(w.hot[0] + w.hot[1]);
    expect(want.hot[0]).toBe(got.hot[0]);
    expect(want.id).not.toBe(got.id);
    // "coat" and "goat" differ only there. "sheep" and "ship" are written differently, but again only there.
    expect([rest(want), want.means === got.means]).toEqual([rest(got), false]);
  }
});

describe.each(words.map((w) => [w.id, w] as const))("%s", (_, w) => {
  test("the slow clock goes only forwards, and back again to the same moment", () => {
    let last = Number.NEGATIVE_INFINITY;
    for (let s = 0; s <= long(w); s += 0.02) {
      const t = real(w, s);
      expect(t).toBeGreaterThan(last);
      expect(slowly(w, t)).toBeCloseTo(s, 6);
      last = t;
    }
    expect(ends(w)).toBeLessThan(long(w));
  });
  test("the mouth never jumps, and it is always a whole one", () => {
    const much = (t: number) => Object.fromEntries(at(w, t).mix);
    let old = much(-0.6);
    for (let t = -0.6; t < w.end + 0.6; t += 0.002) {
      const now = much(t);
      const sum = Object.values(now).reduce((a, b) => a + b, 0);
      expect(sum).toBeCloseTo(1, 6);
      for (const k of new Set([...Object.keys(old), ...Object.keys(now)]))
        expect(Math.abs((now[k] ?? 0) - (old[k] ?? 0))).toBeLessThan(0.2);
      old = now;
    }
  });
  test("the place where it differs is looked at while the mouth is there", () => {
    const key = keyStage(w);
    expect(stageAt(w, keyTime(w))).toBe(key);
    expect(at(w, keyTime(w)).stage).toBe(key);
    expect(keyTime(w)).toBeLessThan(w.end);
  });
  test("it is quiet before the word and after it", () => {
    for (const t of [-0.6, w.end + 0.3]) expect([at(w, t).blow, at(w, t).hum]).toEqual([0, 0]);
  });
  test("its letters stand over their part of the line, one after another", () => {
    const { begins, letters } = track(w);
    expect(begins).toHaveLength(w.stages.length);
    expect(letters.flatMap((l) => l.stages)).toEqual(w.stages.map((_s, i) => i));
    letters.forEach((l, i) => {
      expect(l.to).toBeGreaterThan(l.from);
      if (i) expect(l.from).toBeCloseTo(letters[i - 1]?.to ?? -1, 6);
    });
    expect(letters.at(-1)?.to).toBeLessThanOrEqual(1);
  });
});

test("from one word to the other one sees the same place", () => {
  for (const { want, got } of pairs)
    for (const [a, b] of [
      [want, got],
      [got, want],
    ] as const) {
      expect(stageAt(b, same(a, b, keyTime(a)))).toBe(keyStage(b));
      const last = same(a, b, a.end);
      expect(last).toBeGreaterThan(0);
      expect(last).toBeLessThanOrEqual(b.end + 1e-9);
    }
});
