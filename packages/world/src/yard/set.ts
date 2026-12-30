import {
  BufferAttribute,
  BufferGeometry,
  Color,
  Group,
  MathUtils,
  Mesh,
  MeshBasicMaterial,
  ShaderMaterial,
  Texture,
  Vector3,
} from "three";
import { type Blob3D, bytes, unpack } from "../street/load";
import { Confetti } from "./confetti";
import { Crowd } from "./crowd";
import type { YardLook } from "./look";
import { type Ray, Rays } from "./rays";
import { BEAT, loud, pulse } from "./shine";
import { Rings, Smoke, Sparks, TUBES, Tubes } from "./show";

/** The lenses of the lamps that move (FRONT, BACK and SIDES in packages/world/model/stage.py). */
const HIGH = [-6.3, -4.2, -2.1, 0, 2.1, 4.2, 6.3].map((x) => new Vector3(x, 7.95, -11.05));
const LOW = [-5.6, -2.8, 2.8, 5.6].map((x) => new Vector3(x, 7.95, -15.2));
const SIDES = [-7.6, 7.6].flatMap((x) => [5, 6.6].map((y) => new Vector3(x, y, 0.65)));
const ALL = [...HIGH, ...LOW, ...SIDES];
/** The side of the ground that is closest to us. */
const GROUND_ENDS = 13;
/** From where the picture of the city around was taken, and what part of the way around it shows (stage.py too). */
const CENTER = new Vector3(0, 7, 12);
const LON = [-115, 115] as const;
const LAT = [-62, 52] as const;
/** How bright the brightest light of the show is (MOST in pack_stage.py). */
const MOST = { near: 2.4, ground: 1.6 };

const decode = /* glsl */ `
#include <common>
vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }
vec3 shown(vec3 c) { return sRGBTransferOETF(vec4(clamp(c, 0.0, 1.0), 1.0)).rgb; }`;

async function picture(url: string, max: number, count: (n: number) => void, signal: AbortSignal) {
  const blob = new Blob([await bytes(url, count, signal)], { type: "image/webp" });
  let image = await createImageBitmap(blob, { imageOrientation: "flipY", premultiplyAlpha: "none" });
  const big = Math.max(image.width, image.height);
  if (big > max) {
    const less = await createImageBitmap(image, {
      resizeWidth: Math.round((image.width * max) / big),
      resizeHeight: Math.round((image.height * max) / big),
      resizeQuality: "medium",
    });
    image.close();
    image = less;
  }
  const t = new Texture(image);
  t.flipY = false;
  t.anisotropy = 4;
  t.needsUpdate = true;
  t.onUpdate = () => image.close();
  return t;
}

/** What the set is told every frame. */
export interface Moment {
  eye: Vector3;
  /** Seconds since the show began, or null when there is none. */
  show: number | null;
  /** The middle of the floor of light, and half its size. */
  floor: { x: number; z: number; w: number; h: number };
  /** How full of light the floor is, from 0 to 1. */
  full: number;
  calm: boolean;
}

/** The rock stage: the ground and all that stands on it, its lamps and tubes, the people and the city around. */
export class StageSet {
  readonly group = new Group();
  #look: YardLook;
  #painted: ShaderMaterial[] = [];
  #tubes: Tubes;
  #rings: Rings;
  #sparks: Sparks;
  #smoke: Smoke;
  #rays: Rays;
  #lamps: Ray[];
  #crowd: Crowd;
  #confetti: Confetti;
  #colors: Color[];
  #time = 0;
  #near?: BufferGeometry;
  #around?: MeshBasicMaterial;
  #kit = Number.POSITIVE_INFINITY;
  /** The colours of the tubes now, for the glass of the floor too. */
  readonly tubes = Array.from({ length: TUBES }, () => new Color());
  bright = 1;

  constructor(look: YardLook) {
    this.#look = look;
    const { inked } = look.tiles;
    this.#colors = look.lamps.map((c) => new Color(c));
    this.#tubes = new Tubes(inked);
    this.#rings = new Rings(inked, look.lamps);
    this.#sparks = new Sparks(inked);
    this.#smoke = new Smoke(inked);
    this.#rays = new Rays(ALL.length, inked);
    this.#lamps = ALL.map((from) => ({
      from,
      to: from.clone(),
      color: new Color(),
      much: 0,
      wide: 1,
    }));
    this.#crowd = new Crowd(inked);
    this.#confetti = new Confetti(inked, look.lamps);
    for (const { mesh } of this.#parts) this.group.add(mesh);
  }

  get #parts() {
    return [this.#tubes, this.#rings, this.#sparks, this.#smoke, this.#rays, this.#crowd, this.#confetti];
  }

  /** `max` is the largest side of a map, in pixels. */
  async load(count: (n: number) => void, signal: AbortSignal, max: number) {
    const { maps, model } = this.#look;
    const map = (url: string | null) => (url ? picture(url, max, count, signal) : null);
    const [file, near, ground, nearGlow, groundGlow, around, people] = await Promise.all([
      bytes(model, count, signal),
      map(maps.near),
      map(maps.ground),
      map(maps.nearGlow),
      map(maps.groundGlow),
      map(maps.around),
      map(maps.people),
    ]);
    const blob = unpack(file);
    this.#crowd.dress(people);
    this.#kit = blob.kit as unknown as number;
    const floor = this.#solid(blob, "ground", ground, groundGlow);
    // Behind us the square goes on: the same ground again, as in a mirror, so that no picture ends before it does.
    const behind = floor.clone();
    behind.scale.z *= -1;
    behind.position.z = 2 * GROUND_ENDS - behind.position.z;
    this.group.add(floor, behind, this.#solid(blob, "near", near, nearGlow), this.#city(around));
  }
  #solid(blob: Blob3D, name: "near" | "ground", map: Texture | null, glow: Texture | null) {
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(blob[`${name}P`] as Int16Array, 4));
    g.setAttribute("uv", new BufferAttribute(blob[`${name}U`] as Uint16Array, 2, true));
    g.setIndex(new BufferAttribute(blob[`${name}I`] as Uint16Array, 1));
    if (name === "near") this.#near = g;
    const m = new ShaderMaterial({
      uniforms: {
        map: { value: map },
        glow: { value: glow },
        most: { value: MOST[name] },
        shines: { value: glow ? 1 : 0 },
        lamps: { value: [new Color(), new Color(), new Color()] },
        house: { value: 1 },
      },
      vertexShader: /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
      fragmentShader: /* glsl */ `
${decode}
uniform sampler2D map, glow;
uniform float most, shines, house;
uniform vec3 lamps[3];
varying vec2 vUv;
void main() {
  vec3 c = texture2D(map, vUv).rgb;
  if (shines < 0.5) { gl_FragColor = vec4(c, 1.0); return; }
  vec3 g = texture2D(glow, vUv).rgb;
  g *= g * most;
  vec3 light = g.r * lamps[0] + g.g * lamps[1] + g.b * lamps[2];
  vec3 base = lin(c) * house;
  gl_FragColor = vec4(shown(base + (1.0 - base) * (1.0 - exp(-light * 1.5))), 1.0);
}`,
    });
    if (name === "ground") {
      m.polygonOffset = true;
      m.polygonOffsetFactor = 1;
      m.polygonOffsetUnits = 1;
    }
    this.#painted.push(m);
    const how = blob[name] as { scale: number; move: [number, number, number] };
    const mesh = new Mesh(g, m);
    mesh.position.set(...how.move);
    mesh.scale.setScalar(how.scale);
    mesh.frustumCulled = false;
    mesh.renderOrder = -1;
    return mesh;
  }
  /** The city was taken as one wide picture. It is laid on the fronts of the houses, where they stand. */
  #city(map: Texture | null) {
    const [side, back, front] = [13.4, -22, 26];
    const way: [x: number, z: number][] = [];
    for (let i = 0; i <= 24; i++) way.push([-side, front + ((back - front) * i) / 24]);
    for (let i = 1; i < 16; i++) way.push([-side + (2 * side * i) / 16, back]);
    for (let i = 0; i <= 24; i++) way.push([side, back + ((front - back) * i) / 24]);
    const high = [-0.05, 2, 4, 6, 9, 12, 16, 21, 27, 34, 42];
    const xyz: number[] = [];
    const uv: number[] = [];
    const index: number[] = [];
    const deg = 180 / Math.PI;
    high.forEach((y, j) => {
      way.forEach(([x, z], i) => {
        xyz.push(x, y, z);
        const [dx, dz] = [x - CENTER.x, CENTER.z - z];
        const lon = Math.atan2(dx, dz) * deg;
        const lat = Math.atan2(y - CENTER.y, Math.hypot(dx, dz)) * deg;
        uv.push(
          MathUtils.clamp((lon - LON[0]) / (LON[1] - LON[0]), 0.002, 0.998),
          MathUtils.clamp((lat - LAT[0]) / (LAT[1] - LAT[0]), 0.002, 0.998),
        );
        if (i + 1 < way.length && j + 1 < high.length) {
          const [k, n] = [j * way.length + i, way.length];
          index.push(k, k + 1, k + n + 1, k, k + n + 1, k + n);
        }
      });
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
    g.setAttribute("uv", new BufferAttribute(new Float32Array(uv), 2));
    g.setIndex(index);
    if (map) map.colorSpace = "srgb";
    const mesh = new Mesh(g, new MeshBasicMaterial({ map, side: 2, depthWrite: false }));
    this.#around = mesh.material;
    mesh.frustumCulled = false;
    mesh.renderOrder = -3;
    return mesh;
  }

  /** The drums, the keyboard and the guitars that stand on the stage. A band that brings its own takes them away. */
  kit(there: boolean) {
    this.#near?.setDrawRange(0, there ? Number.POSITIVE_INFINITY : this.#kit);
  }
  fire() {
    this.#confetti.fire();
  }
  quiet() {
    this.#confetti.stop();
  }

  step(dt: number, { eye, show: since, floor, full, calm }: Moment) {
    // Until the first beat everything is as it was.
    const show = since === null || since < 0 ? null : since;
    this.#time += calm ? dt * 0.12 : dt;
    const t = this.#time;
    const on = show === null ? 0 : loud(show);
    const beat = calm || show === null ? 0.5 : pulse(show);
    const bar = show === null ? 0 : Math.floor(show / BEAT / 2);
    const pick = (i: number) => this.#colors[(i + bar) % this.#colors.length] as Color;
    // Light on what stands on the stage: a breath of it all the time, and hits with the drums.
    for (const m of this.#painted) {
      const lamps = m.uniforms.lamps?.value as Color[];
      lamps.forEach((c, i) => {
        const idle = 0.05 + 0.04 * Math.sin(t * 0.5 + i * 2.1) + full * 0.1;
        const hit = on * (0.2 + 0.5 * beat) * ((bar + i) % 3 === 2 && !calm ? 0.4 : 1);
        c.copy(pick(i)).multiplyScalar(idle + hit);
      });
      (m.uniforms.house as { value: number }).value = 1 - 0.55 * on;
    }
    // The city steps back into the dark while they play.
    this.#around?.color.setScalar(this.#look.tiles.inked ? 1 : 1 - 0.42 * on);
    // The tubes: the colours stand, and run outwards with the music.
    const b = (show ?? 0) / BEAT;
    this.tubes.forEach((c, i) => {
      const ring = Math.abs(i - 4);
      const step = show === null ? 0 : Math.floor(b * 2);
      c.copy(
        this.#colors[
          (ring + 3 * this.#colors.length - (calm ? 0 : step % this.#colors.length)) % this.#colors.length
        ] as Color,
      );
      const wave = 0.86 + 0.14 * Math.sin(t * 0.9 - ring * 0.8);
      const hit = calm ? 0.9 : 0.3 + 0.9 * pulse(Math.max(0, (show ?? 0) - ring * 0.035));
      c.multiplyScalar(MathUtils.lerp(wave, hit, on));
    });
    this.bright = 1 + on;
    this.#tubes.step(this.tubes);
    this.#rings.step(on * (calm ? 0.8 : 0.35 + 0.65 * beat));
    // Sparks on the first hit, in the middle and at the end.
    const bang = (at: number) =>
      MathUtils.smoothstep(b, at, at + 0.2) * (1 - MathUtils.smoothstep(b, at + 1.6, at + 2.6));
    this.#sparks.step(t, calm || show === null ? 0 : Math.max(bang(0), bang(8), bang(14)));
    this.#smoke.step(t, calm ? 0 : 0.1 + 0.9 * on, pick(1), pick(2));
    // The lamps look at the floor of light, and swing over the people during the show.
    this.#lamps.forEach((r, i) => {
      const high = i < HIGH.length;
      const low = !high && i < HIGH.length + LOW.length;
      const slow = t * 0.32 + i * 1.3;
      const rest = high
        ? v.set(
            floor.x + (i / (HIGH.length - 1) - 0.5) * floor.w * 0.9 + Math.sin(slow) * 0.5,
            1,
            floor.z + Math.sin(slow * 0.8 + i) * floor.h * 0.25,
          )
        : low
          ? v.set(r.from.x * 0.6 + Math.sin(slow) * 0.4, 1.2, -13)
          : v.set(r.from.x * 0.25, 1, -5 + Math.sin(slow) * 0.8);
      const swing = calm ? 0 : Math.sin((b * Math.PI) / 4 + i * 0.55);
      const party = high
        ? w.set(r.from.x * 1.1 + swing * 6, i % 2 ? 0 : 1, i % 2 ? 6 + 3 * swing : -4)
        : low
          ? w.set(r.from.x * 1.6 + swing * 5, 22, -9 + swing * 3)
          : w.set(r.from.x * 0.2 + swing * 3, 16 - (i % 2) * 14, -12);
      r.to.lerp(rest.lerp(party, on), calm ? 1 : 1 - Math.exp(-dt * 7));
      r.color.copy(pick(i));
      r.much = MathUtils.lerp(
        high ? 0.34 + 0.25 * full : 0.2,
        low ? 0.24 + 0.3 * beat : 0.35 + 0.45 * beat,
        on,
      );
      r.wide = MathUtils.lerp(high ? 0.95 : 0.8, low ? 2.2 : 1.6, on);
    });
    this.#rays.step(this.#lamps, eye, t);
    this.#crowd.step(show === null ? t * 0.35 : b, calm ? 0 : on, pick(0), pick(3));
    this.#confetti.step(calm ? 9 : dt);
  }
  dispose() {
    this.group.traverse((o) => {
      if (!(o instanceof Mesh) || this.#parts.some((p) => p.mesh === o)) return;
      o.geometry.dispose();
      const m = o.material as ShaderMaterial;
      for (const u of Object.values(m.uniforms ?? {})) if (u.value instanceof Texture) u.value.dispose();
      (o.material as MeshBasicMaterial).map?.dispose();
      m.dispose();
    });
    for (const part of this.#parts) part.dispose();
  }
}

const [v, w] = [new Vector3(), new Vector3()];
