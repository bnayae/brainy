import { BufferAttribute, BufferGeometry, Color, Mesh, ShaderMaterial } from "three";
import type { Mark, Tile } from "./ground";

/** Seconds from one line to the next. */
const PACE = 1.15;
/** How far outside of the side that it measures a line runs, in metres. */
const OUT = 0.24;
const outside = { near: [0, -OUT], far: [0, OUT], left: [-OUT, 0], right: [OUT, 0] } as const;

/** Where a line lies: beside its side, or on its place inside. */
const placed = ({ lines, side }: Mark): [from: Tile, to: Tile][] => {
  const [x, y] = side ? outside[side] : [0, 0];
  return lines.map(({ from, to }) => [
    [from[0] + x, from[1] + y],
    [to[0] + x, to[1] + y],
  ]);
};

/**
 * Lines on the ground that lead the eye: each is drawn from its beginning to its end, one after another, and the one that
 * is drawn now has the colour of its number. They stay when all of them were drawn.
 */
export class Trace {
  readonly mesh: Mesh<BufferGeometry, ShaderMaterial>;
  #marks: readonly Mark[] = [];
  #again = 0;
  #at = 0;

  constructor(inked: boolean) {
    this.mesh = new Mesh(
      new BufferGeometry(),
      new ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: {
          at: { value: 0 },
          inked: { value: inked ? 1 : 0 },
          now: { value: new Color(inked ? "#000000" : "#ffd447") },
          done: { value: new Color(inked ? "#000000" : "#ffffff") },
          edge: { value: new Color(inked ? "#ffffff" : "#1b1436") },
        },
        vertexShader: /* glsl */ `
attribute vec4 along;
attribute float cuts;
varying vec4 vAlong;
varying float vCuts;
void main() {
  vAlong = along;
  vCuts = cuts;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}`,
        fragmentShader: /* glsl */ `
#include <common>
uniform float at, inked;
uniform vec3 now, done, edge;
/** How far along the line and across it, how long it is, and which one it is. */
varying vec4 vAlong;
varying float vCuts;
void main() {
  float k = clamp((at - vAlong.w) * 1.5, 0.0, 1.0);
  if (k <= 0.0) discard;
  float end = vAlong.z * k * k * (3.0 - 2.0 * k);
  float u = vAlong.x, v = abs(vAlong.y);
  // The body, a dot where it begins, and the head of an arrow where it comes to.
  float head = min(0.34, vAlong.z * 0.5) * (1.0 - vCuts);
  float body = max(v - 0.055, max(-u, u - (end - head * 0.6)));
  if (vCuts > 0.5) body = max(body, 0.16 - abs(fract(u * 1.9) - 0.5));
  float d = min(body, length(vec2(u, v)) - 0.12 * (1.0 - vCuts));
  float tip = max((u - end) * 0.55 + v * 0.835, end - head - u);
  if (vCuts < 0.5) d = min(d, tip);
  float px = max(fwidth(d), 0.001);
  float ink = smoothstep(px, -px, d);
  float dark = smoothstep(px, -px, d - 0.05);
  // It shines while it is drawn, and a little after that.
  float fresh = 1.0 - smoothstep(0.85, 1.05, at - vAlong.w);
  vec3 c = mix(edge, mix(done, now, fresh), ink);
  float a = max(ink, dark * mix(0.62, 0.95, inked));
  gl_FragColor = vec4(sRGBTransferOETF(vec4(c, 1.0)).rgb, a);
}`,
      }),
    );
    this.mesh.frustumCulled = false;
    // Over what grows there, and under the lengths.
    this.mesh.renderOrder = 5.5;
    this.mesh.visible = false;
  }
  /** Which one is drawn now, from 0, or -1. */
  get now() {
    const i = Math.floor(this.#at);
    return this.mesh.visible && i < this.#marks.length ? i : -1;
  }
  get marks() {
    return this.#marks;
  }
  /** `place` tells where a point of the ground is in the world. */
  show(
    trace: { marks: readonly Mark[]; again: number } | null | undefined,
    place: (t: Tile) => [x: number, z: number],
    up: number,
    fresh: boolean,
  ) {
    const marks = trace?.marks ?? [];
    if (!fresh && marks === this.#marks && (trace?.again ?? 0) === this.#again) return;
    if (!marks.length && !this.#marks.length) return;
    this.#marks = marks;
    this.#again = trace?.again ?? 0;
    this.#at = 0;
    this.mesh.visible = marks.length > 0;
    const xyz: number[] = [];
    const along: number[] = [];
    const cuts: number[] = [];
    const index: number[] = [];
    const wide = 0.3;
    marks.forEach((mark, i) => {
      for (const [a, b] of placed(mark)) {
        const [ax, az] = place(a);
        const [bx, bz] = place(b);
        const long = Math.hypot(bx - ax, bz - az);
        const [dx, dz] = [(bx - ax) / long, (bz - az) / long];
        const first = cuts.length;
        for (const [u, v] of [
          [-wide, -wide],
          [long + wide, -wide],
          [-wide, wide],
          [long + wide, wide],
        ] as const) {
          xyz.push(ax + dx * u + dz * v, up, az + dz * u - dx * v);
          along.push(u, v, long, i);
          cuts.push(mark.cut ? 1 : 0);
        }
        index.push(...[0, 1, 2, 2, 1, 3].map((n) => n + first));
      }
    });
    const g = new BufferGeometry();
    g.setAttribute("position", new BufferAttribute(new Float32Array(xyz), 3));
    g.setAttribute("along", new BufferAttribute(new Float32Array(along), 4));
    g.setAttribute("cuts", new BufferAttribute(new Float32Array(cuts), 1));
    g.setIndex(index);
    this.mesh.geometry.dispose();
    this.mesh.geometry = g;
    this.mesh.material.side = 2;
  }
  step(dt: number, calm: boolean) {
    this.#at = calm ? this.#marks.length + 1 : this.#at + dt / PACE;
    (this.mesh.material.uniforms.at as { value: number }).value = this.#at;
  }
  dispose() {
    this.mesh.geometry.dispose();
    this.mesh.material.dispose();
  }
}
