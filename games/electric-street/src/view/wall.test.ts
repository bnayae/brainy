import { expect, it } from "vitest";
import { type Board, KINDS, LADDER, make, READY, STAGES, TOP } from "../logic";
import { fits } from "./plan";
import { begins, bodyOf, lay } from "./wall";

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
it("follows one way around through every piece of wire, also between batteries and meters", () => {
  const far = (a: readonly number[], b: readonly number[]) =>
    Math.hypot((a[0] ?? 0) - (b[0] ?? 0), (a[1] ?? 0) - (b[1] ?? 0));
  for (const stage of READY)
    for (const kind of Object.keys(KINDS[stage]))
      for (let seed = 0; seed < 40; seed++) {
        const e = make(stage, kind, TOP, seed);
        const board = e.boards[0] as Board;
        const { parted, laid } = fits(board, e.laid);
        const wall = lay(board, laid, parted);
        const { from, around } = begins(wall);
        // Only the first piece begins at nothing. Any other one that does was lost on the way.
        expect(
          from.filter((v) => v === 0),
          e.id,
        ).toHaveLength(1);
        // And where a piece ends, the next part or piece begins: all of them together are the way around.
        const wires = wall.lines.reduce(
          (sum, l) => sum + l.points.slice(1).reduce((s, p, k) => s + far(l.points[k] ?? p, p), 0),
          0,
        );
        const parts = wall.spots.reduce((sum, p) => sum + bodyOf(p.part), 0);
        // Where the way parts, one of the two is longer than the other.
        if (!JSON.stringify(board.load).includes(`"side"`))
          expect(Math.abs(around - wires - parts), e.id).toBeLessThan(0.02);
      }
});
