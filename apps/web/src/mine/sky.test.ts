import type { Card } from "@brainy/game-sdk";
import { expect, test } from "vitest";
import { Line } from "../path/line";
import { lookAt } from "../path/mountain";
import { behind, inRows, OVER, ROW, rowsOf } from "./sky";

const card = (id: string) => ({ id }) as Card;
const some = (n: number) => Array.from({ length: n }, (_, i) => `a/${i}`);
/** How high a star is with its name, over and under its middle, and how wide with a long name. */
const [UP, DOWN, WIDE] = [36, 66, 78];

test.each([1, 2, 3, 5, 6, 9, 12])("with %i cards no star meets another one, or the path under them", (n) => {
  const ids = some(n);
  const stars = inRows(ids.map(card), ids).map((c) => c.tall);
  const high = rowsOf(n).rows * ROW;
  const at = stars.map(([x, y]) => [(x * 360) / 100, OVER + (y * high) / 100] as const);
  for (const [i, [x, y]] of at.entries()) {
    expect(x - WIDE / 2).toBeGreaterThanOrEqual(0);
    expect(x + WIDE / 2).toBeLessThanOrEqual(360);
    for (const [a, b] of at.slice(i + 1))
      expect(Math.abs(a - x) >= WIDE || Math.abs(b - y) >= UP + DOWN - 12, `${n}: ${i}`).toBe(true);
  }
  const days = Array.from({ length: 30 }, (_, i) => i * 3);
  const line = new Line(days, 95);
  const look = lookAt(line, behind(n)(360, 780));
  const top = Math.min(...[...line.lanterns, line.next].map((l) => (look.z - l.z) * look.unit)) - 30;
  expect(top).toBeGreaterThan(Math.max(...at.map(([, y]) => y)) + DOWN - 8);
});
