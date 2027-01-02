import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { LINE, METAL, TONES, turned } from "./metal";

/** A small balance: a beam on a post, and a thread at each end. */
export const BALANCE = { high: 0.98, wide: 0.44, thread: 0.16 };
const POST = [
  [0, 0.05],
  [0.022, 0.04],
  [0.026, 0.01],
  [0.014, -0.02],
  [0.014, -0.84],
  [0.03, -0.87],
  [0.1, -0.93],
  [0.13, -0.955],
  [0.13, -0.98],
  [0, -0.98],
] as const;

export class Balance {
  readonly group = new T.Group();
  readonly #beam: T.Mesh;
  readonly #threads: T.Mesh[];
  readonly #paint: T.ShaderMaterial;
  readonly #line: T.ShaderMaterial;

  constructor() {
    this.#paint = new T.ShaderMaterial({
      uniforms: { tint: { value: new T.Vector3(...TONES.bronze) } },
      vertexShader:
        "varying vec3 n0,eye;void main(){n0=(modelViewMatrix*vec4(normal,0.)).xyz;vec4 v=modelViewMatrix*vec4(position,1.);eye=v.xyz;gl_Position=projectionMatrix*v;}",
      fragmentShader: `uniform vec3 tint;varying vec3 n0,eye;${METAL}void main(){vec3 w=normalize(n0),f=normalize(-eye),s=normalize(cross(vec3(0.,1.,0.),f)),t=cross(f,s);gl_FragColor=vec4(metal(vec3(dot(w,s),dot(w,t),abs(dot(w,f))),tint,1.,0.),1.);}`,
    });
    this.#line = new T.ShaderMaterial({
      side: T.BackSide,
      vertexShader:
        "void main(){vec4 v=modelViewMatrix*vec4(position,1.);vec2 n=(modelViewMatrix*vec4(normal,0.)).xy;v.xy+=n/max(length(n),1e-4)*.005;v.z-=.003;gl_Position=projectionMatrix*v;}",
      fragmentShader: `void main(){gl_FragColor=vec4(${LINE},1.);}`,
    });
    const both = (g: T.BufferGeometry) => {
      const m = new T.Mesh(g, this.#paint);
      m.add(new T.Mesh(g, this.#line));
      return m;
    };
    const bar = new T.CylinderGeometry(0.013, 0.013, 2 * BALANCE.wide, 14).rotateZ(Math.PI / 2);
    const ends = [-1, 1].map((s) => new T.SphereGeometry(0.026, 16, 12).translate(s * BALANCE.wide, 0, 0));
    const all = [bar, ...ends, new T.SphereGeometry(0.034, 18, 14)];
    for (const g of all) g.deleteAttribute("uv");
    this.#beam = both(mergeGeometries(all));
    const thread = new T.CylinderGeometry(0.005, 0.005, BALANCE.thread, 6).translate(
      0,
      -BALANCE.thread / 2,
      0,
    );
    this.#threads = [0, 1].map(() => new T.Mesh(thread, this.#line.clone()));
    for (const m of this.#threads) (m.material as T.ShaderMaterial).side = T.FrontSide;
    this.group.add(both(turned(POST, 40, 60)), this.#beam, ...this.#threads);
    this.group.visible = false;
    this.lean(0);
  }
  /** Leans to its right (more than 0) or left. Says where the lower ends of its threads are, next to its middle. */
  lean(much: number): [left: T.Vector3, right: T.Vector3] {
    this.#beam.rotation.z = -much;
    const at = [-1, 1].map((s, i) => {
      const p = new T.Vector3(s * Math.cos(much), -s * Math.sin(much), 0).multiplyScalar(BALANCE.wide);
      this.#threads[i]?.position.copy(p);
      return p.setY(p.y - BALANCE.thread);
    });
    return at as [T.Vector3, T.Vector3];
  }
  dispose() {
    this.group.traverse((o) => {
      if (o instanceof T.Mesh) o.geometry.dispose();
    });
    for (const m of this.#threads) (m.material as T.Material).dispose();
    this.#paint.dispose();
    this.#line.dispose();
  }
}
