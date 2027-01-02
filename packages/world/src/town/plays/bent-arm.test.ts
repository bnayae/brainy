import * as T from "three";
import { expect, it } from "vitest";
import { Line, laid } from "./bent-arm";
import { CUTS } from "./cut-map";

const v = (x: number, y: number, z = 0) => new T.Vector3(x, y, z);

it("goes from the shoulder around the elbow to the wrist, without a corner", () => {
  for (const wrist of [v(2, 0), v(1, 1), v(0.2, 0.3), v(1, -1)]) {
    const line = new Line(v(0, 0), v(1, 0), wrist);
    expect(line.at(0).distanceTo(v(0, 0))).toBeLessThan(1e-6);
    expect(line.at(line.long).distanceTo(wrist)).toBeLessThan(1e-6);
    expect(line.elbow).toBeGreaterThan(0.3);
    expect(line.elbow).toBeLessThan(line.long);
    // Near its ends it is as straight as it was, and it goes on past them.
    expect(line.at(-0.2).x).toBeCloseTo(-0.2);
    const ways = Array.from({ length: 41 }, (_, i) => line.at((line.long * i) / 40));
    ways.forEach((p, i) => void (i && expect(p.distanceTo(ways[i - 1] as T.Vector3)).toBeLessThan(0.06)));
  }
});
it("lays each half with its joints on its two ends", () => {
  for (const cut of [CUTS.upper, CUTS.fore]) {
    const all = laid(cut, 8);
    expect(all[0]?.k).toBeLessThan(0);
    expect(all.at(-1)?.k).toBeGreaterThan(1);
    expect(all[0]?.path[1]).toBeCloseTo(0);
    expect(all.at(-1)?.path[1]).toBeCloseTo(cut.size[1]);
  }
});
