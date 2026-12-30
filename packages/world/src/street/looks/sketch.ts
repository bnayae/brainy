import { Color } from "three";
import { BakedPlace } from "../place/baked";
import court from "../rooftops/court.json";
import type { Point } from "../scenery";
import type { Mark, Model, StreetLook } from "./look";
import { around, Faces, ROOF, STATUE, slopes } from "./parts";

const ink = new Color("#111111");
const white = new Color("#ffffff");

const roof: Model = (p, _index, mark) => {
  const f = new Faces();
  const { inset, outer } = around(p);
  f.prism(p, -0.5, 0, white);
  f.prism(inset, -0.4, 0.02, white, true);
  f.frame(p, outer, -0.3, 0.16, white);
  for (const { a, b, long, at, seams } of slopes(outer)) {
    f.quad([...a, ROOF], [...b, ROOF], [...b, 0.16], [...a, 0.16], white, true);
    const w = 0.018 / long;
    for (const t of seams)
      f.quad(
        [...at(t - w, 0.02), ROOF],
        [...at(t + w, 0.02), ROOF],
        [...at(t + w, 0.02), 0.16],
        [...at(t - w, 0.02), 0.16],
        ink,
        true,
      );
  }
  lines(f, p, inset, outer, ROOF, mark);
  return f.group();
};

const statue: Model = (p, _index, mark) => {
  const f = new Faces();
  const { inset, outer } = around(p);
  f.prism(outer, STATUE, 0, white, true);
  f.prism(p, STATUE, 0.03, white);
  f.prism(inset, STATUE, 0.05, white, true);
  lines(f, p, inset, outer, STATUE, mark);
  return f.group();
};

/** The ink: the edges that go into the depth and the far end, the front, and hatching on the right answer. */
function lines(
  f: Faces,
  p: readonly Point[],
  inset: readonly Point[],
  outer: readonly Point[],
  back: number,
  mark: Mark,
) {
  const next = (shape: readonly Point[], i: number) => shape[(i + 1) % shape.length] as Point;
  outer.forEach((q, i) => {
    const [x, y] = q;
    const r = 0.03;
    f.prism(
      [
        [x - r, y - r],
        [x + r, y - r],
        [x + r, y + r],
        [x - r, y + r],
      ],
      back,
      0.2,
      ink,
      true,
    );
    f.line(q, next(outer, i), back, 0.08, ink);
  });
  const w = mark === "right" ? 0.13 : 0.065;
  for (const [shape, wide] of [
    [outer, w],
    [p, w * 0.7],
    [inset, w * 0.6],
  ] as const)
    shape.forEach((q, i) => {
      f.line(q, next(shape, i), 0.2, wide, ink);
    });
  if (mark !== "right") return;
  const [a, b, c] = inset as [Point, Point, Point];
  for (let k = 1; k < 9; k++) {
    const along = (s: Point, e: Point): Point => [
      s[0] + ((e[0] - s[0]) * k) / 9,
      s[1] + ((e[1] - s[1]) * k) / 9,
    ];
    f.line(along(a, b), along(a, c), 0.19, 0.035, ink);
  }
}

/** The part of the street that the map of the ground covers: the same as in packages/world/model/street.py. */
const COVERED = { x: -30, y: -26, width: 90, height: 40 };

/** The same city as a drawing: black ink on white paper. */
export const sketch: StreetLook = {
  place: (signal) =>
    new BakedPlace(
      {
        street: new URL("../../../assets/street.bin", import.meta.url).href,
        maps: {
          near: new URL("../../../assets/sketch-near.webp", import.meta.url).href,
          ground: new URL("../../../assets/sketch-ground.webp", import.meta.url).href,
          far: new URL("../../../assets/sketch-far.webp", import.meta.url).href,
          decal: new URL("../../../assets/sketch-decal.webp", import.meta.url).href,
          sky: null,
          skyFar: new URL("../../../assets/sketch-sky-far.webp", import.meta.url).href,
        },
        air: { color: "#ffffff", far: 330 },
        court: { paint: { inked: true, line: "#111111" }, shapes: court, map: COVERED },
      },
      signal,
    ),
  gateMap: new URL("../../../assets/sketch-gate.webp", import.meta.url).href,
  people: {
    inked: true,
    sun: "#ffffff",
    shade: "#9a9a9a",
    edge: "#ffffff",
    shadow: 0.16,
  },
  gate: { inked: true, lights: ["#111111", "#111111", "#111111", "#111111"] },
  circles: { inked: true, line: "#111111", fill: ["#ffffff"] },
  marks: {
    corner: { fill: "#b9b9b9", line: "#111111", edge: "#ffffff" },
    square: { fill: "#ffffff", line: "#111111", clear: 0.35 },
    outline: "#111111",
    sign: { back: "#ffffff", text: "#111111", line: "#111111", font: '"Rubik Variable", sans-serif' },
  },
  models: { roof, statue },
  front: { roof: 0.21, statue: 0.21 },
};
