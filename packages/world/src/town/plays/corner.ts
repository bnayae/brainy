import * as T from "three";
import type { Craft } from "./craft";
import { STAND } from "./crate";
import { CUTS, things } from "./cutouts";
import { joined, toned } from "./inked";
import { Monkey } from "./monkey";
import { Puppet } from "./puppet";
import { Stall } from "./stall";

// The van with the oranges and the watermelons, and beside its box: a barrel with a round board on it, and a small monkey that sits on two old boxes and
// waits for something. What whoever plays cuts or squeezes lies here.

/** Where the barrel stands, as the stand sees it, and how high what lies on its board is. */
export const BARREL = [2.03, 3.98] as const;
export const ON = 0.94;
/** Where whoever plays stands, and which way one looks to the barrel. */
export const SPOT = [1.4, 3.78] as const;
export const TO = Math.atan2(BARREL[0] - SPOT[0], BARREL[1] - SPOT[1]);
const SEAT = [2.66, 0.86, 3.4] as const;
const TURN = -0.5;
const BOARD = 0.47;
/** Its box is higher than the others, so it stands further behind it. */
const BACK = 0.75;

/**
 * Both were painted over a picture of these very shapes, from where one looks at the corner (model/stall/corner.py). So each
 * point of them knows where it is in that painting.
 */
const PAINTED = { from: [3.55, 2.45, 8.6], to: [2.4, 0.5, 3.72], fov: 17, size: [2720, 1530] } as const;
const SHAPE = {
  vertexShader: `attribute vec3 seen;varying vec3 u;void main(){u=seen;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D map;varying vec3 u;void main(){gl_FragColor=vec4(texture2D(map,u.xy/u.z,-.6).rgb,1.);}`,
} as const;
/** A shape of the stand with its painting on it. */
function painted(craft: Craft, shape: T.BufferGeometry, cut: "barrel" | "boxes") {
  const eye = new T.PerspectiveCamera(PAINTED.fov, PAINTED.size[0] / PAINTED.size[1]);
  eye.position.set(...PAINTED.from);
  eye.lookAt(...PAINTED.to);
  eye.updateMatrixWorld();
  const { at, size } = CUTS[cut];
  const [x0, y0] = CUTS[cut].corner;
  const p = shape.getAttribute("position");
  const seen = new Float32Array(p.count * 3);
  const q = new T.Vector4();
  for (let i = 0; i < p.count; i++) {
    q.set(p.getX(i), p.getY(i), p.getZ(i), 1)
      .applyMatrix4(eye.matrixWorldInverse)
      .applyMatrix4(eye.projectionMatrix);
    // First where it is in the picture, in its points, and then in the painting of this part.
    const x = (((q.x / q.w + 1) / 2) * PAINTED.size[0] - x0) / size[0];
    const y = (((1 - q.y / q.w) / 2) * PAINTED.size[1] - y0) / size[1];
    seen.set([(at[0] + x * at[2]) * q.w, (1 - at[1] - y * at[3]) * q.w, q.w], i * 3);
  }
  shape.setAttribute("seen", new T.BufferAttribute(seen, 3));
  const paint = craft.own(new T.ShaderMaterial({ ...SHAPE, uniforms: { map: { value: null } } }));
  const mesh = new T.Mesh(craft.own(shape), paint);
  mesh.visible = false;
  craft.own({
    dispose: things.use((t) => {
      paint.uniforms.map = { value: t };
      mesh.visible = true;
    }),
  });
  craft.group.add(mesh);
}
const only = (g: T.BufferGeometry) => toned(g, "#ffffff");
const barrel = () => {
  const side = [0.27, 0.315, 0.335, 0.34, 0.335, 0.315, 0.27];
  const high = ON - 0.04;
  return joined([
    only(
      new T.LatheGeometry(
        side.map((r, i) => new T.Vector2(r, (i / (side.length - 1)) * high)),
        26,
      ),
    ),
    only(new T.CylinderGeometry(BOARD, BOARD, 0.04, 36).translate(0, ON - 0.02, 0)),
    only(new T.TorusGeometry(BOARD - 0.004, 0.02, 6, 36).rotateX(Math.PI / 2).translate(0, ON - 0.02, 0)),
  ]).translate(BARREL[0], 0, BARREL[1]);
};
/** Two boxes of slats, one on the other and a little askew. */
const boxes = () => {
  const one = (y: number, turn: number, w: number, h: number) => {
    const parts: T.BufferGeometry[] = [];
    const slat = (a: number, b: number, c: number, x: number, v: number, z: number) =>
      parts.push(only(new T.BoxGeometry(a, b, c).translate(x, v, z)));
    for (const e of [-1, 1]) {
      for (const f of [-1, 1]) slat(0.05, h, 0.05, e * (w / 2 - 0.03), h / 2, f * (w / 2 - 0.03));
      for (let i = 0; i < 3; i++) {
        const v = h * (0.17 + 0.33 * i);
        slat(w, h * 0.25, 0.025, 0, v, e * (w / 2));
        slat(0.025, h * 0.25, w, e * (w / 2), v, 0);
      }
    }
    slat(w, 0.03, w, 0, h - 0.015, 0);
    return parts.map((p) => p.rotateY(turn).translate(0, y, 0));
  };
  return joined([...one(0, 0.12, 0.62, 0.44), ...one(0.44, -0.16, 0.54, 0.42)])
    .rotateY(TURN)
    .translate(SEAT[0], 0, SEAT[2]);
};

export class Corner {
  readonly monkey: Monkey;
  readonly #craft: Craft;
  readonly #van: Stall;
  constructor(craft: Craft, calm: boolean) {
    this.#craft = craft;
    craft.bounds = STAND;
    this.#van = new Stall(craft, calm, "fruit", BACK);
    painted(craft, barrel(), "barrel");
    painted(craft, boxes(), "boxes");
    craft.solid(...BARREL, 0.6, 0.6);
    craft.solid(SEAT[0], SEAT[2], 0.6, 0.6);
    this.monkey = new Monkey(calm, new Puppet(craft, false));
    const { group } = this.monkey;
    craft.add(group, SEAT[0] - 0.1, SEAT[1], SEAT[2] + 0.17);
    group.rotation.y = TURN;
    group.scale.setScalar(1.02);
  }
  /** `me`: where whoever plays is, as the stand sees it. */
  step(
    dt: number,
    cam: T.Camera,
    me: readonly [x: number, z: number] | null,
    near: readonly [x: number, z: number] | null = me,
  ) {
    this.#craft.step(dt, cam, !!me);
    this.#van.step(dt, near);
    this.monkey.step(dt, me ? Math.max(-1, Math.min(1, (me[0] - SEAT[0]) / 3)) : 0);
  }
  dispose() {
    this.#craft.dispose();
  }
  /** What the monkey sees there, as the stand sees it. */
  out(x: number, y: number, z: number): T.Vector3 {
    const { group: g } = this.monkey;
    return new T.Vector3(x, y, z).multiplyScalar(g.scale.x).applyQuaternion(g.quaternion).add(g.position);
  }
  /** Where its lips are seen in its painted face, and so much nearer to whoever looks than that face is. */
  lips(near: number): T.Vector3 {
    const { x, y, z } = this.monkey.lips;
    const at = this.out(x, y, z);
    return at.addScaledVector(EYE.clone().sub(at).normalize(), near);
  }
  /** And the other way. */
  in(at: T.Vector3): T.Vector3 {
    const { group: g } = this.monkey;
    return at.clone().sub(g.position).applyQuaternion(g.quaternion.clone().invert()).divideScalar(g.scale.x);
  }
  /** Which way it looks. */
  get turn() {
    return TURN;
  }
  /** Something that lies flat leans by so much towards whoever looks, who sees then what is in it. */
  static shows(much: number): T.Quaternion {
    return new T.Quaternion().setFromAxisAngle(new T.Vector3(Math.cos(LOOKS), 0, -Math.sin(LOOKS)), much);
  }
  /** Both of them in the picture. */
  shot(upright: boolean, near = 0): [Point, Point, number] {
    return upright
      ? [[3.55, 2.45, 8.6 - near], [2.06, 1.38, 3.75], 42]
      : [[3.3, 1.9, 7.4 - near], [1.95, 1.4, 3.75], 31];
  }
}
/** From where one looks there, upright and on its side. */
const EYE = new T.Vector3(3.42, 2.2, 8);
type Point = readonly [x: number, y: number, z: number];
/** From which side one looks, as an angle of the stand. */
const LOOKS = 0.34;
