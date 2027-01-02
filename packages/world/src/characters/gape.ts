import {
  BufferGeometry,
  Color,
  DoubleSide,
  Float32BufferAttribute,
  type Matrix3,
  type Matrix4,
  Mesh,
  ShaderMaterial,
  Vector3,
} from "three";

// An open mouth for who is drawn with only a line for a mouth. Its upper edge is that line, and it opens downwards from there:
// dark inside, a row of teeth, a tongue, and ink around it, as the mouths that were drawn open.

/** One point of the drawn line, from one corner to the other, and how it moves when it smiles. */
export interface Lip {
  at: Vector3;
  smile: Vector3;
}
/** Into so many it is cut from one corner to the other. */
const ACROSS = 18;
/** How far it opens, and how thick its ink is, as a share of how wide it is. */
const DEEP = 0.42;
const INK = 0.035;
/** So much of the line opens. The corners stay drawn. */
const WIDE = 0.8;
/** What is in it, from behind to the front: from where to where down, how wide, and its colour. */
const LAYERS = [
  { from: -INK / DEEP, to: 1 + INK / DEEP, wide: 1 + INK * 1.4, color: "#2e1512" },
  { from: 0, to: 1, wide: 1, color: "#6a2f2c" },
  { from: 0.62, to: 1, wide: 0.66, color: "#bd6a5e" },
  { from: 0.02, to: 0.25, wide: 0.9, color: "#efe4d8" },
] as const;

/** The same line in even steps, from left to right. */
function even(line: readonly Lip[], k: number): Lip {
  const first = (line[0] as Lip).at.x;
  const x = first + k * ((line.at(-1) as Lip).at.x - first);
  const i = Math.max(
    1,
    line.findIndex((p) => p.at.x >= x),
  );
  const [a, b] = [line[i - 1] as Lip, line[i] as Lip];
  const part = Math.min(1, Math.max(0, (x - a.at.x) / (b.at.x - a.at.x || 1)));
  return { at: a.at.clone().lerp(b.at, part), smile: a.smile.clone().lerp(b.smile, part) };
}

/** Points that lie close together from left to right become one. */
export function lineOf(points: readonly Lip[], steps = 14): Lip[] {
  const xs = points.map((p) => p.at.x);
  const [from, to] = [Math.min(...xs), Math.max(...xs)];
  const rows = Array.from({ length: steps }, () => ({ at: new Vector3(), smile: new Vector3(), n: 0 }));
  for (const p of points) {
    const row = rows[Math.min(steps - 1, Math.floor(((p.at.x - from) / (to - from || 1)) * steps))];
    if (!row) continue;
    row.at.add(p.at);
    row.smile.add(p.smile);
    row.n++;
  }
  const line = rows
    .filter((r) => r.n)
    .map(({ at, smile, n }) => ({ at: at.divideScalar(n), smile: smile.divideScalar(n) }));
  // A line of the pen has points on both of its sides. What opens is a calm curve between them.
  for (let pass = 0; pass < 6; pass++) {
    const was = line.map(({ at, smile }) => ({ at: at.clone(), smile: smile.clone() }));
    for (let i = 1; i < line.length - 1; i++) {
      const [p, a, b] = [line[i], was[i - 1], was[i + 1]] as [Lip, Lip, Lip];
      p.at.lerp(a.at.clone().lerp(b.at, 0.5), 0.5);
      p.smile.lerp(a.smile.clone().lerp(b.smile, 0.5), 0.5);
    }
  }
  return line;
}

/** `line`: the drawn mouth while the body rests, y up and the face to z. `to` brings it into the space of the head. */
export function gape(line: readonly Lip[], to: Matrix4, turn: Matrix3): Mesh<BufferGeometry, ShaderMaterial> {
  const long = (line.at(-1) as Lip).at.x - (line[0] as Lip).at.x;
  const at: number[] = [];
  const moves: number[] = [];
  const tone: number[] = [];
  const front: number[] = [];
  const index: number[] = [];
  LAYERS.forEach(({ from, to: down, wide, color }, layer) => {
    const c = new Color(color);
    for (let i = 0; i <= ACROSS; i++) {
      const u = (i / ACROSS) * 2 - 1;
      const { at: p, smile } = even(line, 0.5 + 0.5 * u * wide * WIDE);
      // Round below, and full towards the corners.
      const deep = Math.sqrt(Math.max(0, 1 - (u * wide) ** 2 / Math.max(1, wide) ** 2)) * DEEP * long;
      // The tongue is round at its top too.
      const starts = layer === 2 ? 1 - (1 - from) * Math.sqrt(1 - u * u) : from;
      for (const k of [starts, down]) {
        const low =
          layer === 3 ? Math.min(k * DEEP * long, deep) : layer === 0 && k < 0 ? k * DEEP * long : k * deep;
        // The face goes back a little towards the chin.
        const way = new Vector3(0, -low, -0.12 * Math.max(0, low)).add(smile);
        at.push(...p.clone().applyMatrix4(to).toArray());
        moves.push(...way.applyMatrix3(turn).toArray());
        tone.push(c.r, c.g, c.b);
        front.push(layer);
      }
      if (!i) continue;
      const n = at.length / 3;
      index.push(n - 4, n - 3, n - 2, n - 2, n - 3, n - 1);
    }
  });
  const g = new BufferGeometry();
  g.setAttribute("position", new Float32BufferAttribute(at, 3));
  g.setAttribute("moves", new Float32BufferAttribute(moves, 3));
  g.setAttribute("tone", new Float32BufferAttribute(tone, 3));
  g.setAttribute("front", new Float32BufferAttribute(front, 1));
  g.setIndex(index);
  const m = new Mesh(
    g,
    new ShaderMaterial({
      side: DoubleSide,
      uniforms: { open: { value: 0 } },
      vertexShader: `attribute vec3 moves, tone;attribute float front;uniform float open;varying vec3 c;
void main() {
  c = tone;
  vec4 view = modelViewMatrix * vec4(position + moves * open, 1.0);
  // Just before the skin, and each layer before the one behind it.
  view.z += 0.006 + 0.0006 * front;
  gl_Position = projectionMatrix * view;
}`,
      fragmentShader: `varying vec3 c;
void main() {
  gl_FragColor = vec4(c, 1.0);
  #include <colorspace_fragment>
}`,
    }),
  );
  m.frustumCulled = false;
  m.visible = false;
  return m;
}
