import { BufferAttribute, BufferGeometry, MathUtils, Vector3 } from "three";
import { frame, GAP, type Way } from "./path";

/** How much of a vessel one painted picture covers: how many times it goes round, and how long it is in metres. */
export const TILE = { long: 13, wide: 8.4 };
const ROUND = 36;
const ALONG = 0.6;
/** How far from a fork the vessels flow into each other, in metres along each of them, and how soft the meeting is. */
const MEET = { before: 9, after: 20, soft: 0.7 };

const [p, d, g, q] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];

/** Those that meet at the beginning of this one, and at its end. */
function meeting(way: Way, s: number): { way: Way; from: number; to: number }[] {
  const start = way.before && way.before.next.length > 1 && s < MEET.after ? way.before : undefined;
  const fork = start ?? (way.next.length > 1 && s > way.long - MEET.before ? way : undefined);
  if (!fork) return [];
  return [
    { way: fork, from: fork.long - MEET.before * 2.4, to: fork.long },
    ...fork.next.map((w) => ({ way: w, from: 0, to: MEET.after * 1.6 })),
  ];
}

/** How much light comes from ahead there. At a fork both sides begin alike. */
const SAME = 0.42;
export const lightOf = (way: Way, s: number) =>
  MathUtils.lerp(
    way.before
      ? MathUtils.lerp(
          way.part.side ? SAME : way.before.part.light,
          way.part.light,
          MathUtils.smoothstep(s, 5, 17),
        )
      : way.part.light,
    SAME,
    way.next.length > 1 ? MathUtils.smoothstep(s, way.long - 26, way.long - 4) : 0,
  );
const between = (way: Way, s: number) =>
  way.part.side ? MathUtils.smoothstep(s, 3, 8.5) * (1 - MathUtils.smoothstep(s, 11, 22)) : 0;

/** How many pictures go round it. What goes straight on from another one has as many, so that no line shows there. */
export const roundOf = (way: Way): number =>
  way.before?.next.length === 1 || way.before?.part.id === "trunk"
    ? roundOf(way.before)
    : Math.max(1, Math.round((2 * Math.PI * way.radius(way.long / 2)) / TILE.wide));

export const swells = (at: number, turn: number, much: number) =>
  1 + much * (0.035 * Math.sin(at * 0.55 + 2 * turn) + 0.03 * Math.sin(at * 0.9 - 3 * turn + 1));

/** The wall of one vessel. Where it meets others it opens into them, and what is inside another one isn't drawn. */
export function wallOf(way: Way): BufferGeometry {
  const rings = Math.round(way.long / ALONG);
  const many = (rings + 1) * (ROUND + 1);
  const position = new Float32Array(many * 3);
  const normal = new Float32Array(many * 3);
  const uv = new Float32Array(many * 2);
  /** More than nothing: it is on this side of the fork, in metres. */
  const own = new Float32Array(many);
  /** What stands between the two sides of a fork is darker, so that one sees two ways and not one wall. */
  const shade = new Float32Array(many);
  const light = new Float32Array(many);
  const f = frame();
  const start = way.frame(0, frame());
  const around = roundOf(way);
  const aside = way.part.id === "venule" ? GAP.seam[0] - GAP.angle / (2 * Math.PI) : 0;
  for (let i = 0; i <= rings; i++) {
    const s = (i / rings) * way.long;
    way.frame(s, f);
    const r = way.radius(s);
    const others = meeting(way, s);
    const at = way.start + s;
    // Where nobody gets to it is closed, and not a hole into nothing.
    const shut =
      (way.before ? 1 : Math.sqrt(MathUtils.smoothstep(s, 0, 5))) *
      (way.part.away ? Math.sqrt(MathUtils.smoothstep(way.long - s, 0, 5)) : 1);
    const calm = Math.min(
      way.before && way.before.next.length > 1 ? MathUtils.smoothstep(s, MEET.after, MEET.after + 8) : 1,
      way.next.length > 1 ? MathUtils.smoothstep(way.long - s, MEET.before, MEET.before + 8) : 1,
    );
    const field = (q: Vector3) => {
      let a = Number.POSITIVE_INFINITY;
      for (const o of others) {
        const { far, s: at } = o.way.nearest(q, o.from, o.to);
        const b = far - o.way.radius(at);
        const h = Math.max(MEET.soft - Math.abs(a - b), 0);
        a = Math.min(a, b) - (h * h) / (4 * MEET.soft);
      }
      return a;
    };
    for (let j = 0; j <= ROUND; j++) {
      const k = i * (ROUND + 1) + j;
      const turn = (j / ROUND) * Math.PI * 2;
      d.copy(f.right).multiplyScalar(Math.cos(turn)).addScaledVector(f.up, Math.sin(turn));
      // A living wall isn't a pipe: it swells a little here and there, but not where vessels meet.
      const swell = swells(at, turn, calm);
      let far = r * swell * shut;
      // Where vessels meet the wall doesn't move with the heart, so that no gap opens between them.
      let mine = others.length ? 0.8 : 1;
      if (others.length) {
        let [a, b] = [r * 0.5, r * 2.4];
        for (let n = 0; n < 11; n++) {
          const m = (a + b) / 2;
          if (field(p.copy(f.at).addScaledVector(d, m)) < 0) a = m;
          else b = m;
        }
        far = a;
        p.copy(f.at).addScaledVector(d, a);
        // The two sides of a fork are alike, so they meet in the plane between them.
        if (way.part.side && s < MEET.after) {
          q.copy(p).sub(start.at);
          mine = Math.min(mine, q.dot(start.right) * way.part.side, q.dot(start.ahead) + 0.05);
        }
        const e = 0.06;
        g.set(0, 0, 0);
        for (const axis of ["x", "y", "z"] as const) {
          p[axis] += e;
          g[axis] = field(p);
          p[axis] -= 2 * e;
          g[axis] -= field(p);
          p[axis] += e;
        }
        g.normalize().negate();
      } else g.copy(d).negate();
      p.copy(f.at).addScaledVector(d, far);
      p.toArray(position, k * 3);
      g.toArray(normal, k * 3);
      uv[k * 2] = (j / ROUND) * around + aside;
      uv[k * 2 + 1] = at / TILE.long;
      own[k] = mine;
      light[k] = lightOf(way, s);
      shade[k] = between(way, s) * Math.max(0, -Math.cos(turn) * way.part.side) ** 0.7;
    }
  }
  const index = new Uint16Array(rings * ROUND * 6);
  let n = 0;
  for (let i = 0; i < rings; i++)
    for (let j = 0; j < ROUND; j++) {
      const a = i * (ROUND + 1) + j;
      const b = a + ROUND + 1;
      index.set([a, a + 1, b, b, a + 1, b + 1], n);
      n += 6;
    }
  const out = new BufferGeometry();
  out.setAttribute("position", new BufferAttribute(position, 3));
  out.setAttribute("normal", new BufferAttribute(normal, 3));
  out.setAttribute("uv", new BufferAttribute(uv, 2));
  out.setAttribute("own", new BufferAttribute(own, 1));
  out.setAttribute("shade", new BufferAttribute(shade, 1));
  out.setAttribute("light", new BufferAttribute(light, 1));
  out.setIndex(new BufferAttribute(index, 1));
  out.computeBoundingSphere();
  return out;
}
