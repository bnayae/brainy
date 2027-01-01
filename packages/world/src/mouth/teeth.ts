import * as T from "three";
import { bell, clamp, lerp, pow, smooth as sm } from "./math";
import { between, every, Form, PART, Sheet } from "./sheet";

/** What it is made of: one cutting edge, one point, two small rises, or four of them. */
const [EDGE, POINT, TWO, FOUR] = [0, 1, 2, 3];
type Tooth = readonly [wide: number, high: number, deep: number, kind: number];
/** From the middle outwards, the upper ones and the lower ones, in centimetres. */
const TEETH: readonly (readonly Tooth[])[] = [
  [
    [0.86, 1, 0.62, EDGE],
    [0.68, 0.9, 0.56, EDGE],
    [0.76, 1, 0.72, POINT],
    [0.7, 0.84, 0.86, TWO],
    [0.68, 0.8, 0.88, TWO],
    [0.98, 0.74, 1.06, FOUR],
    [0.92, 0.7, 1.02, FOUR],
  ],
  [
    [0.55, 0.86, 0.54, EDGE],
    [0.6, 0.88, 0.56, EDGE],
    [0.69, 0.96, 0.68, POINT],
    [0.7, 0.84, 0.76, TWO],
    [0.72, 0.8, 0.8, TWO],
    [1.06, 0.76, 1, FOUR],
    [1, 0.72, 0.98, FOUR],
  ],
];
const GAP = 0.016;
export type Row = 0 | 1;
const row = (low: Row) => TEETH[low] as readonly Tooth[];

/** The bow that the teeth stand on: a place on it, and which way it goes there, so far from the middle. */
function bow(low: Row) {
  const [wide, deep, front] = low ? [2.56, 4.75, -0.34] : [2.82, 5, 0];
  const points: (readonly [far: number, x: number, z: number, way: number])[] = [];
  let [far, px, pz] = [0, 0, front];
  for (let i = 0; i <= 800; i++) {
    const t = (i / 800) * 1.62;
    const x = wide * Math.sin(t);
    const z = front - deep * (1 - Math.cos(t));
    far += Math.hypot(x - px, z - pz);
    [px, pz] = [x, z];
    points.push([far, x, z, Math.atan2(deep * Math.sin(t), wide * Math.cos(t))]);
  }
  return (at: number) => {
    let [a, b] = [0, points.length - 1];
    while (b - a > 1) {
      const m = (a + b) >> 1;
      if ((points[m]?.[0] ?? 0) >= at) b = m;
      else a = m;
    }
    return points[b] as (typeof points)[number];
  };
}

/** How many points a tooth has: around it, and from the gum to its edge. */
const [AROUND, DOWN] = [24, 20];
/** What hides of it in the gum. */
const HIDES = 0.34;
/** The rows that are enough to see a tooth: all of those at its edge, where its form is. */
const EDGES = [0, 0.4, 0.7].map((v) => Math.round(v * DOWN)).concat([3, 2, 1, 0].map((n) => DOWN - n));
export function teeth(low: Row): Form {
  const along = bow(low);
  const at: number[] = [];
  const colours: number[] = [];
  const how: number[] = [];
  const index: number[] = [];
  const few: number[] = [];
  const [white, root, colour] = [new T.Color("#fdf8ee"), new T.Color("#f4e4cb"), new T.Color()];
  let far = 0;
  row(low).forEach(([wide, high, deep, kind], k) => {
    const [, ax, az, way] = along(far + wide / 2);
    far += wide + GAP;
    const [cos, sin] = [Math.cos(way), Math.sin(way)];
    const back = kind >= TWO;
    /** The last rows are close together, where the edge is round. */
    const round = back ? 0.24 : 0.13;
    const last = back ? [0.5, 0.79, 0.95, 1] : [0, 0.62, 0.91, 1];
    const bulge = back ? 2.6 : 3;
    for (const side of [-1, 1]) {
      const base = at.length / 3;
      for (let j = 0; j <= DOWN; j++) {
        const v = j < DOWN - 3 ? j / DOWN : 1 - round + round * (last[j - DOWN + 3] as number);
        const cap = (1 - clamp((v - 1 + round) / round) ** bulge) ** (1 / bulge);
        const belly = lerp(0.8, 1, sm(0, 0.62, v));
        for (let i = 0; i < AROUND; i++) {
          const a = (i / AROUND) * Math.PI * 2;
          const [c, q] = [Math.cos(a), Math.sin(a)];
          const thin = kind === POINT ? lerp(1, 0.84, sm(0.7, 1, v)) : 1;
          const x = pow(c, back ? 0.62 : 0.72) * (wide / 2) * belly * cap * thin;
          let z = pow(q, back ? 0.7 : 0.8) * (deep / 2) * cap;
          if (back) z *= lerp(0.9, 1, bell(v, 0.5, 0.35));
          else {
            z *= q > 0 ? lerp(0.62, 0.34, sm(0.1, 1, v)) : lerp(1, 0.22, sm(0.15, 0.95, v));
            z += 0.1 * bell(v, 0.45, 0.4);
          }
          let y = v * (high + HIDES) - HIDES;
          const inside = 1 - clamp(Math.hypot(x / (wide / 2), z / (deep / 2)));
          if (kind === POINT) y += 0.09 * sm(0.72, 1, v) * (1 - Math.abs(x) / (wide * 0.42));
          if (kind === TWO)
            y += sm(0.8, 1, v) * (0.1 * Math.cos((z / deep) * Math.PI * 4) - 0.03) * sm(0, 0.2, inside + 0.1);
          if (kind === FOUR) {
            const [four, two] = [Math.cos((x / wide) * Math.PI * 4), Math.cos((z / deep) * Math.PI * 4)];
            y += sm(0.8, 1, v) * (0.055 * four + 0.06 * two - 0.03);
          }
          if (kind === EDGE) y -= 0.05 * sm(0.8, 1, v) * (Math.abs(x) / (wide / 2)) ** 3;
          const height = high - y + (k === 1 ? 0.035 : 0) + 0.008 * k * k;
          const off = deep * (back ? 0.5 : 0.28);
          at.push(
            side * (ax + x * cos + z * sin - sin * off),
            low ? -height - 0.02 : height,
            az - x * sin + z * cos - cos * off,
          );
          colour.copy(root).lerp(white, sm(0.15, 0.62, v));
          colours.push(colour.r, colour.g, colour.b);
          how.push(PART.tooth, 0.9, 0, v);
        }
      }
      const turn = side > 0 === !!low;
      index.push(...between(every(1, DOWN), every(1, AROUND), AROUND, turn, base));
      few.push(...between(EDGES, every(1, AROUND), AROUND, turn, base));
    }
  });
  const shape = new T.BufferGeometry();
  shape.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  shape.setAttribute("color", new T.Float32BufferAttribute(colours, 3));
  shape.setAttribute("how", new T.Float32BufferAttribute(how, 4));
  shape.setIndex(index);
  shape.computeVertexNormals();
  return new Form(shape, few);
}

/** The gum: a soft ridge along the teeth, which comes down a little between every two of them. */
export function gum(low: Row): Sheet {
  const sheet = new Sheet(260, 18, { part: PART.gum, wet: 0.6, closed: true, flip: !low });
  const along = bow(low);
  const teeth = row(low);
  const [light, dark, colour] = [new T.Color("#e29a92"), new T.Color("#d27f7c"), new T.Color()];
  const begins: number[] = [];
  let long = 0;
  for (const [wide] of teeth) {
    begins.push(long);
    long += wide + GAP;
  }
  long += 0.1;
  for (let j = 0; j < sheet.rows; j++) {
    const u = (j / (sheet.rows - 1)) * 2 - 1;
    const far = Math.abs(u) * long;
    const side = Math.sign(u) || 1;
    const [, x, z, way] = along(far);
    const k = clamp(
      begins.findLastIndex((b) => b <= far),
      0,
      teeth.length - 1,
    );
    const here = teeth[k] as Tooth;
    const f = clamp((far - (begins[k] as number)) / here[0]);
    const between = Math.abs(f * 2 - 1) ** 2.6;
    const other = teeth[clamp(f < 0.5 ? k - 1 : k + 1, 0, teeth.length - 1)] as Tooth;
    const near = 2 * (f - 0.5) ** 2;
    const high = lerp(here[1], other[1], near);
    const deep = lerp(here[2], other[2], near);
    const thick = lerp(0.66, 1, sm(0.6, 0.85, deep));
    const end = Math.sqrt(Math.max(0, 1 - sm(0.94, 1, Math.abs(u)) ** 2));
    const edge = lerp(high + 0.35, high * 0.95 - between * 0.3, end);
    const top = lerp(high + 0.35, high + 1, end);
    for (let i = 0; i < sheet.cols; i++) {
      const t = (i / sheet.cols) * Math.PI * 2;
      const rise = sm(-1, 1, Math.sin(t));
      const round = 0.045 + 0.13 * sm(0, 0.7, rise) + 0.03 * (1 - between) * bell(rise, 0.3, 0.3);
      const out = pow(Math.cos(t), 0.85) * end * (deep * thick * 0.5 + round);
      const y = (edge + top) / 2 + (pow(Math.sin(t), 0.85) * (top - edge)) / 2;
      const off = out - deep * (deep < 0.75 ? 0.28 : 0.5);
      sheet.put(j, i, [side * (x + Math.sin(way) * off), low ? -y - 0.02 : y, z + Math.cos(way) * off]);
      sheet.paint(j, i, colour.copy(light).lerp(dark, sm(0.35, 1, rise)));
    }
  }
  sheet.done(true);
  return sheet;
}
