import { BufferAttribute, BufferGeometry, CylinderGeometry, MathUtils, PlaneGeometry, Vector3 } from "three";

// Most of the fields is their own drawing. It lies on simple shapes, seen from where it was drawn, so from there it is
// exactly the drawing, and from a little beside it one still can't tell. packages/world/model/fields.py cuts it up.

/** The camera of the drawing, and its size in dots. */
const EYE = new Vector3(0, 7.6, 8.6);
const AHEAD = new Vector3(0, 0, -8.6).sub(EYE).normalize();
const RIGHT = new Vector3().crossVectors(AHEAD, new Vector3(0, 1, 0)).normalize();
const UP = new Vector3().crossVectors(RIGHT, AHEAD);
const [W, H] = [2720, 1530];
const LENS = H / 2 / Math.tan(MathUtils.degToRad(30));

/** A part of the drawing, and where it is kept in its picture: both from the left and from the top, in dots. */
interface Cut {
  from: readonly [x0: number, y0: number, x1: number, y1: number];
  kept: readonly [x0: number, y0: number, x1: number, y1: number];
  size: readonly [w: number, h: number];
}
const whole: Cut = { from: [-560, -400, 3280, 1236], kept: [0, 0, 3840, 1636], size: [3840, 1636] };
const barn: Cut = { from: [160, 170, 930, 690], kept: [0, 0, 770, 520], size: [1024, 1024] };
const bales: Cut = { from: [2050, 450, 2480, 820], kept: [0, 530, 430, 900], size: [1024, 1024] };
/** The fence from the side, at the bottom of the same picture. */
const FENCE = 123 / 1024;

/** Lays a part of the drawing over a shape. Each point says where it is in the picture, times how far away it is. */
export function lay(g: BufferGeometry, { from, kept, size }: Cut): BufferGeometry {
  const at = g.getAttribute("position");
  const seen = new Float32Array(at.count * 3);
  const p = new Vector3();
  for (let i = 0; i < at.count; i++) {
    p.fromBufferAttribute(at, i).sub(EYE);
    const far = Math.max(0.1, p.dot(AHEAD));
    const x = W / 2 + (LENS * p.dot(RIGHT)) / far;
    const y = H / 2 - (LENS * p.dot(UP)) / far;
    const u = (kept[0] + ((x - from[0]) / (from[2] - from[0])) * (kept[2] - kept[0])) / size[0];
    const v = 1 - (kept[1] + ((y - from[1]) / (from[3] - from[1])) * (kept[3] - kept[1])) / size[1];
    seen.set([u * far, v * far, far], i * 3);
  }
  g.setAttribute("seen", new BufferAttribute(seen, 3));
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  return g;
}
/** Flat faces, each by its corners in a row. */
function faces(all: readonly (readonly [number, number, number])[][]) {
  const xyz: number[] = [];
  const index: number[] = [];
  for (const face of all) {
    const first = xyz.length / 3;
    xyz.push(...face.flat());
    for (let i = 2; i < face.length; i++) index.push(first, first + i - 1, first + i);
  }
  const g = new BufferGeometry();
  g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
  g.setIndex(index);
  return g;
}

/** Where the paving ends and the grass begins. */
export const EDGE = 0.56;
/** Where the paving ends on our side. Behind us the meadow goes on. */
export const NEAR_EDGE = 8.6;
/** The grass on our side of the paving: the same meadow, as if in a mirror. */
export const behind = () => {
  const [wide, deep] = [40, 9];
  const g = lay(
    faces([
      [
        [-wide, 0, EDGE],
        [wide, 0, EDGE],
        [wide, 0, EDGE - deep],
        [-wide, 0, EDGE - deep],
      ],
    ]),
    whole,
  );
  const at = g.getAttribute("position");
  for (let i = 0; i < at.count; i++) at.setZ(i, NEAR_EDGE + EDGE - at.getZ(i));
  return g;
};
/** The meadow, up to the far trees, and behind them the city and the sky. */
export const meadow = () => {
  const [far, wide, high] = [-36, 90, 60];
  return lay(
    faces([
      [
        [-wide, 0, EDGE],
        [wide, 0, EDGE],
        [wide, 0, far],
        [-wide, 0, far],
      ],
      [
        [-wide, 0, far],
        [wide, 0, far],
        [wide, high, far],
        [-wide, high, far],
      ],
    ]),
    whole,
  );
};
export const barnShape = () => {
  const [x, z] = [-14.5, -13.4];
  const roof = (s: number) =>
    [
      [x + s * 4.5, 3.6, z + 0.7],
      [x, 7.3, z + 0.7],
      [x, 7.3, z - 8.4],
      [x + s * 4.5, 3.6, z - 8.4],
    ] as [number, number, number][];
  return lay(
    faces([
      [
        [x - 4, 0, z],
        [x + 4, 0, z],
        [x + 4, 4, z],
        [x, 7.2, z],
        [x - 4, 4, z],
      ],
      [
        [x + 4, 0, z],
        [x + 4, 0, z - 8],
        [x + 4, 4, z - 8],
        [x + 4, 4, z],
      ],
      roof(1),
      roof(-1),
    ]),
    barn,
  );
};
/** Six bales of hay: three, two and one. */
export const baleShapes = () =>
  [0, 1, 2].flatMap((k) =>
    Array.from({ length: 3 - k }, (_, i) =>
      lay(
        new CylinderGeometry(0.77, 0.77, 1.3, 28)
          .rotateX(Math.PI / 2)
          .translate(12.2 + (i - (2 - k) / 2) * 1.5, 0.75 + k * 1.3, -8.05),
        bales,
      ),
    ),
  );
/** A fence along the side of the fields, a little further on the left, where the cow stands. It has a picture of its own, so its points are as in any other picture. */
export const fenceShape = (side: number) => {
  const g = new PlaneGeometry(10, 1.2).rotateY(Math.PI / 2).translate(side < 0 ? -10.35 : 9.6, 0.52, -4.55);
  const uv = g.getAttribute("uv");
  const seen = new Float32Array(uv.count * 3);
  for (let i = 0; i < uv.count; i++) {
    seen.set([uv.getX(i), uv.getY(i) * FENCE, 1], i * 3);
  }
  g.setAttribute("seen", new BufferAttribute(seen, 3));
  g.deleteAttribute("normal");
  g.deleteAttribute("uv");
  return g;
};
