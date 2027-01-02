import { expect, it } from "vitest";
import { KINDS, LADDER, make, STAGES, TOP } from "../logic";
import { lay } from "./wall";

it("lays every circuit of the lesson on the wall, each part in a place of its own", () => {
  for (const stage of STAGES)
    for (const [kind, { from }] of Object.entries(KINDS[stage]))
      for (let level = from; level <= TOP; level++)
        for (let seed = 0; seed < 25; seed++) {
          const e = make(stage, kind, level, seed);
          for (const board of [...e.boards, ...e.choices.flatMap((c) => c.board ?? [])]) {
            const wall = lay(board, e.laid);
            const parts = JSON.stringify(board).match(/"id":/g)?.length ?? 0;
            expect(wall.spots.length, e.id).toBeLessThanOrEqual(parts);
            for (const s of wall.spots) {
              expect(s.at[0] > 0 && s.at[0] < wall.wide && s.at[1] > 0 && s.at[1] < wall.high, e.id).toBe(
                true,
              );
              for (const o of wall.spots)
                if (o !== s && o.part.as !== "maybe" && s.part.as !== "maybe")
                  expect(
                    Math.hypot(o.at[0] - s.at[0], o.at[1] - s.at[1]),
                    `${e.id} ${s.part.id} ${o.part.id}`,
                  ).toBeGreaterThan(0.9);
            }
            for (const l of wall.lines)
              for (const p of l.points) expect(Number.isFinite(p[0] + p[1])).toBe(true);
          }
        }
});
it("says at every stage what is made and why, and has a few clues at the sides", () => {
  expect(LADDER.map((s) => s.id)).toEqual([...STAGES]);
  for (const s of LADDER) {
    expect(s.points).toHaveLength(3);
    for (const line of [
      s.makes,
      s.why,
      s.lights,
      s.able,
      s.myth,
      s.truth,
      ...s.points.flatMap((p) => [p.asks, p.says]),
    ]) {
      expect(line.length, line).toBeGreaterThan(4);
      expect(line.length, line).toBeLessThanOrEqual(90);
      expect(line).not.toMatch(/[—–]/);
    }
  }
});
