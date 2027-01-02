import {
  BoxGeometry,
  BufferAttribute,
  Color,
  DoubleSide,
  ExtrudeGeometry,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  MathUtils,
  Matrix4,
  Mesh,
  PlaneGeometry,
  ShaderMaterial,
  Shape,
  type Texture,
} from "three";
import { keenOf } from "../street/keen";
import type { FloorPlan, Tile, YardState } from "../yard/ground";
import type { FieldLook } from "./look";
import { disposeOf, Solid } from "./solid";

/** Metres: how high a bed is, and the wooden floor under it. */
const [HIGH, BASE] = [0.22, 0.06];
/** The most beds of one field, and of plants on them. */
const MOST = 48;
const EACH = 9;
/** How big a plant is before the whole field blooms. */
const YOUNG = 0.55;

/** A rectangle that a line of trees divides: `up` goes from its near left corner to its far right one. */
interface Half {
  x: number;
  w: number;
  up: boolean;
}
export const halvesOf = ({ w, field }: FloorPlan): Half[] => {
  const { peak } = field ?? {};
  if (peak === undefined) return [];
  return [
    { x: 0, w: peak, up: true },
    { x: peak, w: w - peak, up: false },
  ].filter((p) => p.w > 0);
};
/** More than 0 in front of the trees, and less behind them, in metres. */
export function ahead(f: FloorPlan, x: number, y: number): number {
  const p = halvesOf(f).find((q) => x >= q.x && x <= q.x + q.w);
  if (!p) return 9;
  const along = p.up ? x - p.x : p.x + p.w - x;
  return (along * f.h - y * p.w) / Math.hypot(p.w, f.h);
}
const isRoad = ({ field }: FloorPlan, x: number, y: number) => x === field?.down || y === field?.across;

/** What a bed gets: water, in front of the trees and behind them, and light when a hint points at it. */
type Wet = { front: number; back: number; shown: number; sunk: number };

const bed = {
  vertexShader: /* glsl */ `
attribute vec4 wet;
attribute vec4 cut;
attribute float which;
varying vec4 vWet;
varying vec3 vAt, vNormal;
varying vec2 vField;
varying float vSide, vWhich;
void main() {
  vWet = wet;
  vWhich = which;
  vNormal = normal;
  vAt = position;
  vec4 at = instanceMatrix * vec4(position, 1.0);
  vField = at.xz;
  // The line of the trees, as this bed sees it.
  vSide = cut.x * (position.x + 0.5) + cut.y * (0.5 - position.z) + cut.z;
  gl_Position = projectionMatrix * modelViewMatrix * at;
}`,
  fragmentShader: /* glsl */ `
#include <common>
uniform sampler2D map;
uniform float inked, plain, time, still, whole, dim, lifted;
uniform vec3 mud, glow;
varying vec4 vWet;
varying vec3 vAt, vNormal;
varying vec2 vField;
varying float vSide, vWhich;
float hash(vec2 p) { return fract(sin(dot(p, vec2(12.99, 78.23))) * 43758.5); }
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), f.x), mix(hash(i + vec2(0, 1)), hash(i + 1.0), f.x), f.y);
}
${keenOf("false", 2)}
void main() {
  // The half that went over to the other one isn't here.
  if (lifted > 0.5 && vSide < 0.0) discard;
  float n = floor(vWhich + 0.5);
  vec2 cell = vec2(mod(n, 4.0), floor(n / 4.0));
  vec2 top = vec2(vAt.x + 0.5, 0.5 - vAt.z);
  vec3 c;
  if (vNormal.y > 0.5) c = keen(map, (vec2(cell.x, 0.0) + clamp(top, 0.01, 0.99)) * vec2(0.25, 256.0 / 576.0) + vec2(0.0, 64.0 / 576.0 + (1.0 - cell.y) * 256.0 / 576.0)).rgb;
  else c = keen(map, vec2((cell.x + (abs(vNormal.z) > 0.5 ? vAt.x : vAt.z) * 0.98 + 0.5) * 0.25, (vAt.y + 0.5) * 60.0 / 576.0)).rgb * (abs(vNormal.x) > 0.5 ? 0.72 : 1.0);
  // Without the beds one can't count them: only raked earth is left.
  if (plain > 0.0 && vNormal.y > 0.5) {
    float rake = 0.5 + 0.5 * sin(vField.y * 23.0 + noise(vField * 1.7) * 3.0);
    vec3 earth = inked > 0.5 ? vec3(1.0 - 0.8 * smoothstep(0.72, 0.9, rake) * step(0.28, noise(vField * vec2(1.3, 7.0)))) : mix(vec3(0.33, 0.20, 0.145), vec3(0.47, 0.30, 0.21), rake) * (0.88 + 0.24 * noise(vField * 5.0));
    c = mix(c, earth, plain);
  }
  float front = step(0.0, vSide);
  float water = mix(vWet.y, vWet.x, front);
  float lost = 1.0 - front;
  if (inked > 0.5) {
    // Wet earth has dots, and water that is lost has waves.
    float dots = smoothstep(0.30, 0.22, length(fract(vField * 6.0) - 0.5));
    float waves = smoothstep(0.16, 0.08, abs(fract(vField.y * 4.0 + 0.10 * sin(vField.x * 14.0)) - 0.5));
    c = mix(c, vec3(1.0), water * lost * 0.8);
    c *= 1.0 - 0.75 * water * mix(dots * 0.6, waves, lost);
  } else {
    vec3 damp = c * vec3(0.62, 0.55, 0.58);
    float pool = smoothstep(0.42, 0.56, noise(vField * 2.3) * 0.75 + 0.30);
    float shine = smoothstep(0.80, 0.90, noise(vField * vec2(3.0, 9.0) + (still > 0.5 ? 0.0 : time * 0.25)));
    vec3 puddle = mix(mix(c * 0.45, mud, 0.62), vec3(0.86, 0.95, 1.0), shine * 0.75);
    c = mix(c, mix(damp, mix(damp * 0.8, puddle, pool), lost), water);
  }
  // What isn't asked about steps back: it is darker, and on paper it is lighter.
  float back = dim * lost * (1.0 - water);
  c = inked > 0.5 ? mix(c, vec3(1.0), 0.72 * back) : mix(c, vec3(dot(c, vec3(0.33))) * vec3(0.42, 0.46, 0.60), 0.8 * back);
  float beat = still > 0.5 ? 0.8 : 0.6 + 0.4 * sin(time * 5.0);
  vec2 d = min(top, 1.0 - top);
  float frame = vNormal.y > 0.5 ? smoothstep(0.17, 0.11, min(d.x, d.y)) : 0.0;
  float hint = vWet.z * max(front, whole) * beat;
  c = inked > 0.5 ? mix(c, vec3(0.0), frame * hint) : mix(c, glow, hint * (0.28 + 0.55 * frame));
  gl_FragColor = vec4(c, 1.0);
}`,
};
const plant = {
  vertexShader: /* glsl */ `
attribute vec4 leaf;
attribute vec3 grow;
uniform float time, still;
varying vec2 vUv;
varying float vGrown, vHow;
void main() {
  vUv = leaf.xy + uv * leaf.zw;
  vGrown = grow.x;
  vHow = grow.y;
  vec4 at = instanceMatrix * vec4(position, 1.0);
  at.x += (still > 0.5 ? 0.0 : sin(time * 1.7 + grow.z * 6.3 + at.x) * 0.035) * uv.y * uv.y;
  gl_Position = projectionMatrix * modelViewMatrix * at;
}`,
  fragmentShader: /* glsl */ `
uniform sampler2D map;
uniform float inked;
varying vec2 vUv;
varying float vGrown, vHow;
void main() {
  vec4 c = texture2D(map, vUv);
  if (c.a < 0.45) discard;
  // Wheat is green before it is gold.
  float young = vHow * (1.0 - smoothstep(0.6, 0.95, vGrown));
  if (inked < 0.5) c.rgb = mix(c.rgb, vec3(0.62, 0.92, 0.45) * dot(c.rgb, vec3(0.32, 0.60, 0.08)), young);
  // So many ears together would be all ink.
  if (inked > 0.5) c.rgb = mix(c.rgb, vec3(1.0), 0.5 * vHow);
  gl_FragColor = vec4(c.rgb, 1.0);
}`,
};
/** Where each plant is in its picture: from the left and from the bottom, and how wide and high (model/fields.py). */
const [PW, PH] = [1536, 512];
const box = (x: number, y: number, w: number, h: number) =>
  [x / PW, 1 - (y + h) / PH, w / PW, h / PH] as const;
const LEAF = {
  tree: [box(0, 4, 398, 502), box(400, 4, 396, 502)],
  sunflower: [box(800, 0, 192, 384), box(992, 0, 192, 384)],
  young: [box(1440, 0, 96, 224), box(1440, 256, 96, 224)],
  wheat: [box(1184, 0, 256, 256), box(1184, 256, 256, 256)],
} as const;

export { LEAF };

/** The same number every time for a place, from 0 to 1. */
export const chance = (a: number, b: number, c = 0) => {
  const s = Math.sin(a * 127.1 + b * 311.7 + c * 74.7) * 43758.5453;
  return s - Math.floor(s);
};
const m = new Matrix4();
const ease = (t: number) => t * t * (3 - 2 * t);
/** A little more than there, and back. */
const spring = (t: number) => 1 + 2.4 * (t - 1) ** 3 + 1.4 * (t - 1) ** 2;

/**
 * One ploughed field: its beds, the trees or the road that divide it, and all that grows on it. Its near left corner is
 * at 0, x goes right and z towards us.
 */
export class Plot {
  readonly group = new Group();
  floor: FloorPlan;
  #look: FieldLook;
  #slab: ShaderMaterial;
  #crop: "sunflower" | "wheat";
  #beds: InstancedMesh<BoxGeometry, ShaderMaterial>;
  #plants: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  #trees: InstancedMesh<PlaneGeometry, ShaderMaterial>;
  #base = new Group();
  /** What is behind the trees, as a piece of the field that turns and is laid on what is in front of them. */
  #sheet = new Group();
  /** The line around what is asked about, on every field that trees divide. */
  #line = new Group();
  #dim = 0;
  #dimTo = 0;
  #now = new Map<string, Wet>();
  #to = new Map<string, Wet>();
  /** How far each bed has grown: 0 is only sprouts, and 1 is all of it. */
  #grown = new Map<string, number>();
  #bloom = false;
  #plain = 0;
  #plainTo = 0;
  #fold = 0;
  #foldTo = 0;
  #join = 0;
  #joinTo = 0;
  /** Seconds since this field was laid, for the trees that come up. */
  #age = 99;
  #time = 0;
  /** How far the tractor has opened each road, from the far end, from 0 to 1. */
  opened = { down: 1, across: 1 };

  constructor(look: FieldLook, crop: "sunflower" | "wheat", glow: string) {
    this.#look = look;
    this.#crop = crop;
    this.floor = { w: 6, h: 4 };
    const inked = { value: look.inked ? 1 : 0 };
    const g = new BoxGeometry(1, 1, 1);
    g.setAttribute("wet", new InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
    g.setAttribute("cut", new InstancedBufferAttribute(new Float32Array(MOST * 4), 4));
    g.setAttribute("which", new InstancedBufferAttribute(new Float32Array(MOST), 1));
    this.#beds = new InstancedMesh(
      g,
      new ShaderMaterial({
        ...bed,
        uniforms: {
          map: { value: null },
          inked,
          plain: { value: 0 },
          time: { value: 0 },
          still: { value: 0 },
          whole: { value: 0 },
          dim: { value: 0 },
          lifted: { value: 0 },
          mud: { value: srgb(look.mud) },
          glow: { value: warm(glow) },
        },
      }),
      MOST,
    );
    const cards = (n: number) => {
      const p = new PlaneGeometry(1, 1).translate(0, 0.5, 0);
      p.setAttribute("leaf", new InstancedBufferAttribute(new Float32Array(n * 4), 4));
      p.setAttribute("grow", new InstancedBufferAttribute(new Float32Array(n * 3), 3));
      const material = new ShaderMaterial({
        ...plant,
        side: DoubleSide,
        uniforms: { map: { value: null }, inked, time: { value: 0 }, still: { value: 0 } },
      });
      return new InstancedMesh(p, material, n);
    };
    this.#plants = cards(MOST * EACH);
    this.#trees = cards(16);
    for (const mesh of [this.#beds, this.#plants, this.#trees]) mesh.frustumCulled = false;
    this.#slab = slab(look, glow);
    this.#sheet.visible = false;
    this.group.add(this.#base, this.#beds, this.#plants, this.#trees, this.#sheet, this.#line);
  }
  /** Another colour for the light of a hint. */
  paint(glow: string) {
    if (this.#look.inked) return;
    (this.#beds.material.uniforms.glow as { value: Color }).value.copy(warm(glow));
    (this.#slab.uniforms.glow as { value: Color }).value.copy(srgb(glow));
  }
  dress(beds: Texture, plants: Texture) {
    for (const [mesh, map] of [
      [this.#beds, beds],
      [this.#plants, plants],
      [this.#trees, plants],
    ] as const)
      (mesh.material.uniforms.map as { value: Texture | null }).value = map;
  }

  // ---- What it shows

  /** Another field. Its trees come up one after another, and its roads are opened by the tractor. */
  lay(floor: FloorPlan, tiles: YardState["tiles"], calm: boolean) {
    this.floor = floor;
    this.#now.clear();
    this.#to.clear();
    this.#grown.clear();
    this.#bloom = false;
    this.#fold = this.#foldTo = this.#join = this.#joinTo = 0;
    this.#age = calm ? 99 : 0;
    this.opened = calm ? { down: 1, across: 1 } : { down: 0, across: 0 };
    this.#plain = tiles === "none" ? 1 : 0;
    this.#floorOf(floor);
    this.#sheetOf(floor);
    this.#lineOf(floor);
    this.group.position.set(leftOf(floor), 0, -1);
  }
  show(s: YardState) {
    this.#plainTo = s.tiles === "clear" ? 0 : 1;
    this.#foldTo = s.folded ? 1 : 0;
    this.#joinTo = s.joined ? 1 : 0;
    this.#dimTo = s.marked ? 1 : 0;
    (this.#beds.material.uniforms.whole as { value: number }).value = s.whole ? 1 : 0;
    this.#to.clear();
    for (const t of s.lit) this.#wet(t).front = 1;
    for (const t of s.spilled) this.#wet(t).back = 1;
    for (const t of s.shown) this.#wet(t).shown = 1;
    if (!s.lit.length) this.#bloom = false;
  }
  /** Another field is asked about. What bloomed here stays, and everything else is as it was. */
  rest() {
    this.#foldTo = this.#joinTo = this.#plainTo = this.#dimTo = 0;
    if (!this.#bloom) this.#to.clear();
    for (const wet of this.#to.values()) wet.back = wet.shown = 0;
  }
  #wet([x, y]: Tile): Wet {
    const key = `${x},${y}`;
    const have = this.#to.get(key) ?? { front: 0, back: 0, shown: 0, sunk: 0 };
    this.#to.set(key, have);
    return have;
  }
  /** One bed, or the piece of it that is on one side of the trees, gets its water. */
  pour(tile: Tile, inside: boolean) {
    this.#wet(tile)[inside ? "front" : "back"] = 1;
  }
  /** Exactly enough: everything opens, a wave from the near side to the far one. */
  bloom() {
    if (!this.#bloom) this.#since = 0;
    this.#bloom = true;
    this.#age = Math.max(this.#age, 50);
  }
  #since = 0;

  /** The wood under the beds, and the road on it. */
  #floorOf({ w, h }: FloorPlan) {
    disposeOfAll(this.#base);
    this.#base.clear();
    const { road, ink, inked } = this.#look;
    const s = new Solid().box(road, [w / 2, BASE / 2, -h / 2], [w + 0.26, BASE, h + 0.26]);
    this.#base.add(s.done(ink, inked, inked ? 0.045 : 0.014));
  }
  #lineOf(f: FloorPlan) {
    disposeOfAll(this.#line);
    this.#line.clear();
    const { peak } = f.field ?? {};
    if (peak === undefined) return;
    const { inked, ink } = this.#look;
    const s = new Solid();
    const points = [
      [0, 0],
      [f.w, 0],
      [peak, f.h],
    ] as const;
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % 3] as readonly [number, number];
      s.pipe(inked ? "#111111" : "#fffbe6", [x, 0, -y], [u, 0, -v], 0.055, 0.055, 6);
    });
    this.#line.add(s.done(ink, inked, inked ? 0.01 : 0.028));
  }
  #sheetOf(f: FloorPlan) {
    disposeOfAll(this.#sheet);
    this.#sheet.clear();
    for (const p of halvesOf(f)) {
      const { w } = p;
      const shape = new Shape();
      // Around the middle of its own rectangle, because half a turn around it lays one half on the other.
      const [a, b, c] = p.up
        ? [
            [-w / 2, -f.h / 2],
            [w / 2, f.h / 2],
            [-w / 2, f.h / 2],
          ]
        : [
            [w / 2, -f.h / 2],
            [w / 2, f.h / 2],
            [-w / 2, f.h / 2],
          ];
      shape.moveTo(...(a as [number, number])).lineTo(...(b as [number, number]));
      shape.lineTo(...(c as [number, number])).closePath();
      const half = new Group();
      half.position.set(p.x + w / 2, 0, -f.h / 2);
      const g = new ExtrudeGeometry(shape, { depth: SLAB, bevelEnabled: false }).rotateX(-Math.PI / 2);
      // So that its beds are where the beds of the field are.
      const { count } = g.getAttribute("position");
      const from = new Float32Array(count * 2).map((_, i) => ((i % 2 ? f.h : w) / 2) % 1);
      g.setAttribute("from", new BufferAttribute(from, 2));
      half.add(new Mesh(g, this.#slab), this.#rim([a, b, c] as [number, number][]));
      this.#sheet.add(half);
    }
  }
  #rim(points: [number, number][]) {
    const s = new Solid();
    points.forEach(([x, y], i) => {
      const [u, v] = points[(i + 1) % points.length] as [number, number];
      s.pipe(this.#look.inked ? "#111111" : "#ffffff", [x, SLAB, -y], [u, SLAB, -v], 0.045, 0.045, 6);
    });
    return s.done(this.#look.ink, this.#look.inked, this.#look.inked ? 0.008 : 0.022);
  }

  // ---- Every frame

  step(dt: number, calm: boolean) {
    this.#time += dt;
    this.#age += dt;
    this.#since += dt;
    const go = (a: number, b: number, speed: number) =>
      calm ? b : a + MathUtils.clamp(b - a, -dt * speed, dt * speed);
    this.#fold = go(this.#fold, this.#foldTo, this.#foldTo ? 0.36 : 1.6);
    this.#join = go(this.#join, this.#joinTo, this.#joinTo ? 1.3 : 4);
    this.#dim = go(this.#dim, this.#dimTo, 2.5);
    this.#plain = go(this.#plain, this.#age > 1.4 || !this.#plainTo ? this.#plainTo : this.#plain, 0.9);
    const { w, h, field } = this.floor;
    const trees = field?.peak !== undefined;
    const { wet, cut, which } = this.#beds.geometry.attributes as Record<string, InstancedBufferAttribute>;
    const leaf = this.#plants.geometry.getAttribute("leaf") as InstancedBufferAttribute;
    const grow = this.#plants.geometry.getAttribute("grow") as InstancedBufferAttribute;
    const gap = MathUtils.lerp(0.9, 1.001, this.#plain);
    const slide = ease(this.#join) * 0.5;
    let [n, k] = [0, 0];
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const key = `${x},${y}`;
        const now = this.#now.get(key) ?? { front: 0, back: 0, shown: 0, sunk: 0 };
        const to = this.#to.get(key);
        this.#now.set(key, now);
        now.front = go(now.front, to?.front ?? 0, 4);
        now.back = go(now.back, to?.back ?? 0, 4);
        now.shown = go(now.shown, to?.shown ?? 0, 5);
        const road = isRoad(this.floor, x, y);
        if (road) {
          const { down, across } = this.opened;
          const by = Math.max(
            x === field?.down ? down * h - (h - 1 - y) : -9,
            y === field?.across ? across * w - (w - 1 - x) : -9,
          );
          now.sunk = Math.max(now.sunk, MathUtils.clamp(by, 0, 1));
        }
        const high = HIGH * (1 - now.sunk);
        const dx = field?.down === undefined ? 0 : x < field.down ? slide : x > field.down ? -slide : 0;
        const dz = field?.across === undefined ? 0 : y < field.across ? -slide : y > field.across ? slide : 0;
        // A road that is opened is flat ground: only water is seen on it.
        const flat = road && now.sunk > 0.98;
        if (!flat || now.back > 0.01 || now.shown > 0.01) {
          const wide = (flat ? 0.98 : gap) * (road ? 1 - slide * 1.9 : 1);
          m.makeScale(wide, Math.max(flat ? 0.012 : 0.02, high), wide);
          m.setPosition(x + 0.5 + dx, BASE + Math.max(0.006, high / 2) + 0.002, -y - 0.5 + dz);
          this.#beds.setMatrixAt(n, m);
          wet?.setXYZW(n, now.front, now.back, now.shown, now.sunk);
          const p = halvesOf(this.floor).find((q) => x >= q.x && x < q.x + q.w);
          // On a road everything is on the wrong side, but a hint is seen on it.
          if (road) cut?.setXYZW(n, 0, 0, now.shown > 0.01 ? 1 : -1, 0);
          else if (p) {
            const s = p.up ? 1 : -1;
            const [a, b] = [(s * h) / p.w, -1];
            cut?.setXYZW(n, a, b, (p.up ? x - p.x : p.x + p.w - x) * (h / p.w) - y, 0);
          } else cut?.setXYZW(n, 0, 0, 1, 0);
          which?.setX(n, Math.floor(chance(x, y, 3) * 8));
          n++;
        }
        const aim =
          now.front > 0.5 && !road ? (this.#bloom && this.#since > (y + x * 0.4) * 0.09 ? 1 : YOUNG) : 0;
        const was = this.#grown.get(key) ?? 0;
        const grown = go(was, aim, aim > was ? 2.2 : 3);
        this.#grown.set(key, grown);
        if (grown > 0.01) k = this.#sow(k, x, y, dx, dz, grown, leaf, grow);
      }
    this.#beds.count = n;
    this.#beds.instanceMatrix.needsUpdate = true;
    for (const a of [wet, cut, which]) if (a) a.needsUpdate = true;
    this.#plants.count = k;
    this.#plants.instanceMatrix.needsUpdate = true;
    leaf.needsUpdate = true;
    grow.needsUpdate = true;
    this.#wood();
    this.#turn();
    for (const mesh of [this.#beds, this.#plants, this.#trees]) {
      const u = mesh.material.uniforms;
      (u.time as { value: number }).value = this.#time;
      (u.still as { value: number }).value = calm ? 1 : 0;
    }
    const u = this.#beds.material.uniforms as Record<string, { value: number }>;
    (u.plain as { value: number }).value = this.#plain;
    (u.dim as { value: number }).value = trees ? this.#dim : 0;
    (u.lifted as { value: number }).value = trees && this.#fold > 0.001 ? 1 : 0;
    // It breathes a little, so that the eye finds it.
    this.#line.visible = trees && this.#dim > 0.01;
    this.#line.position.y =
      BASE + HIGH + 0.02 + (calm ? 0 : 0.035 * (1 + Math.sin(this.#time * 3))) - (1 - this.#dim) * 0.3;
  }
  /** The plants of one bed, and only on the side of the trees where they belong. */
  #sow(
    from: number,
    x: number,
    y: number,
    dx: number,
    dz: number,
    grown: number,
    leaf: InstancedBufferAttribute,
    grow: InstancedBufferAttribute,
  ) {
    let k = from;
    const wheat = this.#crop === "wheat";
    const [across, deep] = wheat ? [1, 4] : [3, 3];
    // The far ones first, so that the near ones are over them.
    for (let j = deep - 1; j >= 0; j--)
      for (let i = 0; i < across; i++) {
        const r = chance(x * 7 + i, y * 5 + j);
        const px = x + (wheat ? 0.5 + (r - 0.5) * 0.08 : 0.2 + i * 0.3 + (r - 0.5) * 0.07);
        const py = y + (wheat ? 0.14 + j * 0.24 : 0.2 + j * 0.3 + (chance(x + i, y + j, 5) - 0.5) * 0.07);
        if (ahead(this.floor, px, py) < (wheat ? 0 : 0.1)) continue;
        const big = spring(MathUtils.clamp(grown, 0, 1)) * (0.88 + r * 0.26);
        const open = grown > 0.75;
        const all = wheat ? LEAF.wheat : open ? LEAF.sunflower : LEAF.young;
        const [u, v, uw, vh] = all[r > 0.5 ? 1 : 0] as readonly [number, number, number, number];
        const turned = chance(i, j, x + y) > 0.5;
        const tall = wheat ? 0.86 * big : open ? 0.86 * big : 0.62 * Math.max(0.2, big);
        const wide = wheat ? 1.02 : tall * (open ? 0.5 : 0.43);
        m.makeScale(wide, tall, 1);
        m.setPosition(px + dx, BASE + HIGH - 0.02, -py + dz);
        this.#plants.setMatrixAt(k, m);
        leaf.setXYZW(k, turned ? u + uw : u, v, turned ? -uw : uw, vh);
        grow.setXYZ(k, grown, wheat ? 1 : 0, r);
        k++;
      }
    return k;
  }
  /** The trees, one for each metre or so of their line. */
  #wood() {
    let n = 0;
    const leaf = this.#trees.geometry.getAttribute("leaf") as InstancedBufferAttribute;
    const grow = this.#trees.geometry.getAttribute("grow") as InstancedBufferAttribute;
    const { h } = this.floor;
    const all = halvesOf(this.floor).flatMap((p) => {
      const many = Math.max(3, Math.round(Math.hypot(p.w, h)));
      return Array.from({ length: many }, (_, i) => {
        const t = (i + 0.5) / many;
        return { x: p.up ? p.x + p.w * t : p.x + p.w * (1 - t), y: h * t, late: t };
      });
    });
    all.sort((a, b) => b.y - a.y);
    for (const { x, y, late } of all) {
      const up = MathUtils.clamp((this.#age - 0.25 - late * 1.1) / 0.5, 0, 1);
      if (!up) continue;
      const r = chance(x, y, 9);
      const [u, v, uw, vh] = LEAF.tree[r > 0.5 ? 1 : 0] as readonly [number, number, number, number];
      const tall = (1.16 + r * 0.22) * spring(up);
      m.makeScale(tall * 0.79, tall, 1);
      m.setPosition(x, BASE + HIGH - 0.03, -y);
      this.#trees.setMatrixAt(n, m);
      leaf.setXYZW(n, u, v, uw, vh);
      grow.setXYZ(n, 1, 0, r);
      n++;
    }
    this.#trees.count = n;
    this.#trees.instanceMatrix.needsUpdate = true;
    leaf.needsUpdate = true;
    grow.needsUpdate = true;
  }
  /** The piece goes up, half around, and down on the other side. */
  #turn() {
    const t = this.#fold;
    this.#sheet.visible = t > 0.001;
    if (!this.#sheet.visible) return;
    const up = Math.sin(Math.PI * MathUtils.clamp(t, 0, 1));
    const turn = ease(MathUtils.clamp((t - 0.22) / 0.56, 0, 1));
    // From its own place in the ground, to on top of the other half.
    const lies = MathUtils.lerp(BASE + HIGH - SLAB, BASE + HIGH + 0.01, turn);
    for (const half of this.#sheet.children) {
      half.position.y = lies + Math.min(1, up * 1.6) * 1.35;
      half.rotation.y = Math.PI * turn;
    }
  }
  /** Where something is on this field, in the world. */
  at(x: number, y: number): [x: number, z: number] {
    return [this.group.position.x + x, this.group.position.z - y];
  }
  dispose() {
    for (const mesh of [this.#beds, this.#plants, this.#trees]) {
      mesh.geometry.dispose();
      mesh.material.dispose();
    }
    disposeOfAll(this.#base);
    disposeOfAll(this.#sheet);
    disposeOfAll(this.#line);
    this.#slab.dispose();
  }
}
/** How thick the piece is that turns, in metres. */
const SLAB = 0.2;
/** The piece that turns: earth in beds of one metre, brighter than the field, and darker on its sides. */
const slab = ({ inked }: FieldLook, glow: string) =>
  new ShaderMaterial({
    uniforms: { inked: { value: inked ? 1 : 0 }, glow: { value: srgb(glow) } },
    vertexShader: /* glsl */ `
attribute vec2 from;
varying vec2 vField;
varying vec3 vNormal;
void main() {
  vField = vec2(position.x, -position.z) + from;
  vNormal = normal;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
    fragmentShader: /* glsl */ `
uniform float inked;
uniform vec3 glow;
varying vec2 vField;
varying vec3 vNormal;
void main() {
  vec2 d = min(fract(vField), 1.0 - fract(vField));
  float gap = smoothstep(0.03, 0.055, min(d.x, d.y));
  float row = 0.5 + 0.5 * sin(vField.y * 31.4);
  bool top = vNormal.y > 0.5;
  vec3 c = inked > 0.5
    ? vec3(top ? gap * (1.0 - 0.25 * step(0.85, row)) : step(0.4, fract((vField.x + vField.y) * 7.0)))
    : top
      ? mix(vec3(0.93, 0.80, 0.58), mix(mix(vec3(0.60, 0.38, 0.24), vec3(0.72, 0.48, 0.31), row), glow, 0.20), gap)
      : vec3(0.36, 0.22, 0.15);
  gl_FragColor = vec4(c, 1.0);
}`,
  });
const disposeOfAll = (g: Group) => {
  for (const c of g.children) disposeOf(c as Group);
};
/** The colour as it is written, for a shader that paints straight on the screen. */
const srgb = (c: string) => new Color().setStyle(c, "srgb").convertLinearToSRGB();
/** The energy of whoever plays, with some white in it. */
const warm = (c: string) => srgb(c).lerp(new Color(1, 1, 1), 0.35);
/** The middles of the two fields, and the left side of a field on one of them. */
export const MIDDLE = { trees: -4, roads: 3.5 } as const;
export const leftOf = ({ w, field }: FloorPlan) =>
  MIDDLE[field?.peak === undefined ? "roads" : "trees"] - w / 2;
