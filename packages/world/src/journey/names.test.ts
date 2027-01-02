import { PerspectiveCamera, Quaternion, Vector3 } from "three";
import { expect, test } from "vitest";
import type { Words } from "../physics/words";
import { place } from "../town/globe/ball";
import type { LonLat } from "../town/globe/earth";
import type { Sight, Way } from "./globe";
import { type Box, meet } from "./labels";
import { type By, lineOf, measured } from "./lines";
import all from "./lines.json" with { type: "json" };
import { Names } from "./names";
import { towardsUs, view } from "./place";

/** As wide as the letters of the app, about. */
const words = { wide: ({ text }: { text: string }) => text.length * 0.56 } as unknown as Words;
/** Somebody looks from a point of the street at this place of the globe. */
function looks(wide: number, high: number) {
  const { from, to, fov } = view[wide < high ? "tall" : "wide"];
  const eye = new PerspectiveCamera(fov, wide / high);
  eye.position.set(...from);
  eye.lookAt(new Vector3(...to));
  eye.updateMatrixWorld();
  eye.updateProjectionMatrix();
  return eye;
}
const turnTo = (at: LonLat, out: Vector3) => new Quaternion().setFromUnitVectors(place(at), out);
/** What stands over the picture of a phone: what is asked, the points at the sides, and the thumbs. */
const over = (wide: number, high: number): Box[] =>
  wide < high
    ? [
        { x: 180, y: 105, wide: 270, high: 60 },
        { x: 31, y: 207, wide: 52, high: 70 },
        { x: 31, y: 293, wide: 52, high: 70 },
        { x: 329, y: 207, wide: 52, high: 70 },
      ]
    : [
        { x: 292, y: 35, wide: 296, high: 60 },
        { x: wide - 40, y: 200, wide: 52, high: 70 },
      ];

const names: Record<string, string> = { "san-francisco": "סן פרנסיסקו", "dar-es-salaam": "דאר א-סלאם" };
const sizes = [
  [360, 780],
  [412, 915],
  [780, 360],
  [1280, 800],
] as const;

test("on every way, in every size and turn, no word is cut, runs over another one or is under a button", () => {
  const ways = Object.keys(all).map((key) => key.split(" ") as [By, string, string]);
  for (const [wide, high] of sizes) {
    const eye = looks(wide, high);
    const out = towardsUs(wide < high);
    for (const [by, from, to] of ways) {
      const line = measured(lineOf(by, from, to));
      const ends = [line.at[0], line.at.at(-1)] as [Vector3, Vector3];
      const at = (v: Vector3): LonLat => [
        Math.atan2(v.x, v.z) * (180 / Math.PI),
        Math.asin(v.y) * (180 / Math.PI),
      ];
      const mid = ends[0].clone().add(ends[1]).normalize();
      // In the middle of it, and turned a little to each side.
      for (const more of [0, -14, 14]) {
        const [lon, lat] = at(mid);
        const way = { by, from, to, look: "gold", lit: true, says: "10,500 ק״מ" } satisfies Way;
        const sight: Sight = {
          ways: [way],
          pins: [
            { at: at(ends[0]), name: names[from] ?? "הליפקס" },
            { at: at(ends[1]), name: names[to] ?? "איסלנד" },
          ],
          to: [lon + more, lat],
        };
        const n = new Names(words);
        const boxes = n.lay(
          sight,
          new Map([[way, line]]),
          turnTo(sight.to, out),
          eye,
          [wide, high, 1],
          over(wide, high),
        );
        const told = `${by} ${from} ${to} ${wide} ${more}`;
        expect(boxes.length, told).toBeGreaterThan(1);
        for (const [i, b] of boxes.entries()) {
          expect(b.x - b.wide / 2, told).toBeGreaterThan(0);
          expect(b.x + b.wide / 2, told).toBeLessThan(wide);
          for (const o of [...boxes.slice(i + 1), ...over(wide, high)])
            expect(meet(b, o, 0), told).toBe(false);
        }
      }
    }
  }
});
