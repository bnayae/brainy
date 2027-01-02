import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { type Air, INK, LIGHT, NOISE, PEN } from "./paint";

/** One part of a small thing: its shape, its colour, and where it is. `glows`: it is light itself. */
export interface Piece {
  g: T.BufferGeometry;
  c: string;
  at?: readonly [number, number, number];
  turn?: readonly [number, number, number];
  size?: number | readonly [number, number, number];
  glows?: boolean;
}
/** Small things at sea, all of one kind drawn in one go: the shape, and its ink. */
export class Things {
  readonly mesh: T.Mesh;
  readonly ink: T.Mesh;
  readonly group = new T.Group();

  constructor(pieces: readonly Piece[], air: Air, line = 0.0017) {
    const parts = pieces.map(({ g, c, at, turn, size = 1, glows }) => {
      const it = g.index ? g.toNonIndexed() : g;
      const m = new T.Matrix4().compose(
        new T.Vector3(...(at ?? [0, 0, 0])),
        new T.Quaternion().setFromEuler(new T.Euler(...(turn ?? [0, 0, 0]))),
        typeof size === "number" ? new T.Vector3().setScalar(size) : new T.Vector3(...size),
      );
      it.applyMatrix4(m);
      const { count } = it.getAttribute("position");
      const k = new T.Color().setStyle(c, T.LinearSRGBColorSpace);
      const rgb = [k.r, k.g, k.b, glows ? 1 : 0];
      it.setAttribute(
        "paint",
        new T.BufferAttribute(
          new Float32Array(count * 4).map((_, i) => rgb[i % 4] as number),
          4,
        ),
      );
      return it;
    });
    const g = mergeGeometries(parts);
    this.mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: air,
        vertexShader:
          "attribute vec4 paint;varying vec3 vN,vP;varying vec4 vC;void main(){vC=paint;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
        fragmentShader: `uniform float low;varying vec3 vN,vP;varying vec4 vC;${NOISE}${LIGHT}
void main(){if(vP.y<low)discard;vec3 n=gl_FrontFacing?vN:-vN;gl_FragColor=vec4(vC.a>.5?vC.rgb:mist(lit(vC.rgb,n,vP,.3,0.),vP),1.);}`,
      }),
    );
    this.ink = new T.Mesh(
      g,
      new T.ShaderMaterial({
        side: T.BackSide,
        vertexShader: `${PEN}void main(){gl_Position=projectionMatrix*pen(modelViewMatrix*vec4(position,1.),normalMatrix*normal,position,${line.toFixed(5)});}`,
        fragmentShader: `void main(){gl_FragColor=${INK};}`,
      }),
    );
    this.group.add(this.mesh, this.ink);
  }
}
const BRASS = "#3a2c30";
/** The lamp of the boat: a little house of brass on a post, with a flame in it. */
export const lantern = (air: Air) =>
  new Things(
    [
      { g: new T.CylinderGeometry(0.02, 0.024, 0.62, 8), c: "#8a5c38", at: [0, -0.42, 0] },
      { g: new T.CylinderGeometry(0.1, 0.11, 0.05, 12), c: BRASS, at: [0, -0.115, 0] },
      { g: new T.CylinderGeometry(0.03, 0.12, 0.09, 12), c: BRASS, at: [0, 0.135, 0] },
      { g: new T.SphereGeometry(0.075, 12, 8), c: "#ffe69e", glows: true },
      ...[0.5, 2.1, 3.7, 5.2].map((a) => ({
        g: new T.CylinderGeometry(0.009, 0.009, 0.22, 4),
        c: BRASS,
        at: [Math.cos(a) * 0.095, 0.01, Math.sin(a) * 0.095] as const,
      })),
    ],
    air,
    0.0014,
  );
/** Where one ties the boat: a barrel that floats, with rope around it, and a small lamp on a pole. */
export const buoy = (air: Air) => {
  const barrel = new T.LatheGeometry(
    [
      [0, -0.34],
      [0.24, -0.34],
      [0.33, -0.12],
      [0.33, 0.12],
      [0.24, 0.34],
      [0, 0.34],
    ].map(([x = 0, y = 0]) => new T.Vector2(x, y)),
    14,
  );
  const hoop = (y: number, r: number, c: string) => ({
    g: new T.TorusGeometry(r, 0.022, 6, 18),
    c,
    at: [0, y + 0.12, 0] as const,
    turn: [Math.PI / 2, 0, 0] as const,
  });
  return new Things(
    [
      { g: barrel, c: "#9a6238", at: [0, 0.12, 0] },
      hoop(0.2, 0.31, "#3a2c30"),
      hoop(-0.06, 0.345, "#e6d3a8"),
      hoop(0, 0.345, "#e6d3a8"),
      { g: new T.CylinderGeometry(0.028, 0.034, 1.05, 7), c: "#7a4a2c", at: [0, 0.95, 0] },
      { g: new T.CylinderGeometry(0.11, 0.12, 0.04, 10), c: BRASS, at: [0, 1.48, 0] },
      { g: new T.CylinderGeometry(0.02, 0.14, 0.11, 10), c: BRASS, at: [0, 1.76, 0] },
      { g: new T.SphereGeometry(0.095, 10, 8), c: "#ffe69e", at: [0, 1.6, 0], glows: true },
    ],
    air,
    0.0015,
  );
};
/** A fish for her: it lies along x, and its head is at the right. */
export const fish = (air: Air) => {
  const fin = (...p: number[]) => {
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.Float32BufferAttribute(p, 3));
    g.computeVertexNormals();
    g.setAttribute("uv", new T.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2));
    return g;
  };
  return new Things(
    [
      { g: new T.SphereGeometry(1, 14, 10), c: "#b9dcea", size: [0.3, 0.13, 0.075] },
      { g: new T.SphereGeometry(1, 14, 8), c: "#4f8fb4", size: [0.27, 0.085, 0.06], at: [-0.01, 0.05, 0] },
      { g: fin(-0.25, 0, 0, -0.5, 0.16, 0, -0.42, 0, 0), c: "#3c7ea6" },
      { g: fin(-0.25, 0, 0, -0.42, 0, 0, -0.5, -0.16, 0), c: "#3c7ea6" },
      { g: fin(0.06, 0.11, 0, -0.14, 0.24, 0, -0.16, 0.09, 0), c: "#3c7ea6" },
      { g: new T.SphereGeometry(0.024, 8, 6), c: "#101018", at: [0.19, 0.035, 0.062] },
      { g: new T.SphereGeometry(0.024, 8, 6), c: "#101018", at: [0.19, 0.035, -0.062] },
    ],
    air,
    0.0015,
  );
};
/** A basket of them, for the boat. */
export const basket = (air: Air) =>
  new Things(
    [
      { g: new T.CylinderGeometry(0.21, 0.16, 0.2, 12, 1, true), c: "#b98b4e", at: [0, 0.1, 0] },
      { g: new T.TorusGeometry(0.21, 0.02, 6, 16), c: "#dcb273", at: [0, 0.2, 0], turn: [Math.PI / 2, 0, 0] },
      { g: new T.CylinderGeometry(0.17, 0.17, 0.02, 12), c: "#5c4026", at: [0, 0.06, 0] },
      ...[0, 1, 2, 3].map((i) => ({
        g: new T.SphereGeometry(1, 8, 6),
        c: i % 2 ? "#b9dcea" : "#8fc3da",
        size: [0.15, 0.05, 0.04] as const,
        at: [0.05 * Math.cos(i * 2), 0.16 + i * 0.022, 0.05 * Math.sin(i * 2)] as const,
        turn: [0, i * 1.3, 0.25] as const,
      })),
    ],
    air,
    0.0011,
  );
