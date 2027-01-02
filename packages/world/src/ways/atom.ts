import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Far } from "./far";
import { at, chance, colour, contact, type Kit, type Look, type Moves, soft } from "./kit";
import type { Show, Way, WayKind } from "./way";

/**
 * To the street of chemistry: the statue of an atom. Each of its rings turns on its own, and one after another they fall
 * into one ring. The ring inside has one ball, the next two and the last three.
 */
const TURN = Math.PI * 2;
const HIGH = 1.74;
const RINGS = [1.36, 1.25, 1.14];
const LIGHTS = ["#ff6fb8", "#ffd257", "#6fe6ff"];
/** The balls, by the ring that each one runs on. */
const BALLS = [0, 1, 1, 2, 2, 2];
/** The last part is the foot, which stays where it is. */
const PARTS = RINGS.length + BALLS.length + 1;
/** The heart: balls of glass, close together. */
const HEART = [
  [0, 0.13, 0.05],
  [0.13, -0.02, 0.07],
  [-0.12, -0.03, 0.09],
  [0.02, -0.14, 0.03],
  [0.09, 0.09, -0.08],
  [-0.09, 0.08, -0.07],
  [0, -0.03, 0.17],
] as const;

class Atom implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #parts: T.IUniform<T.Matrix4[]> = {
    value: Array.from({ length: PARTS }, () => new T.Matrix4()),
  };
  readonly #on: T.IUniform<number[]> = { value: Array(RINGS.length).fill(0) };
  /** How far the balls have run. */
  #runs = 0;
  readonly #heart;
  readonly #way;
  readonly #spill;
  readonly #dust;

  constructor(kit: Kit, far: Far) {
    const stone: Look = { map: kit.picture("slab"), size: [1.5, 0.25], tint: "#cbc5d2" };
    const moves: Moves = {
      head: "attribute vec2 part;attribute vec3 hue,light;",
      tells: "varying vec3 vHue,vLight;",
      code: "int i=int(part.x+.5);vHue=hue;vLight=light*on[int(part.y+.5)];p=(parts[i]*vec4(p,1.)).xyz;n=mat3(parts[i])*n;",
      uniforms: { parts: this.#parts, on: this.#on },
    };
    const paint: Look = { metal: 0.75, shine: 0.4, more: "c*=vHue;own+=vLight;" };
    const all = kit.solid(moves);
    const rgb = (c: string) => colour(c).toArray() as number[];
    const still = { part: [PARTS - 1, 0], hue: [1, 1, 1], light: [0, 0, 0] };
    all
      .add(new T.CylinderGeometry(0.98, 1.04, 0.15, 6), stone, [0, 0.075, 0], 0.012, still)
      .add(new T.CylinderGeometry(0.62, 0.7, 0.13, 6), stone, [0, 0.21, 0], 0.012, still)
      .add(
        new T.CylinderGeometry(0.035, 0.06, 0.42, 12),
        { tint: "#7a5038", metal: 0.85, shine: 0.3 },
        [0, 0.42, 0],
        0.007,
        still,
      );
    // Its sign stands behind it, on two posts of its own, further out than any ring turns.
    for (const x of [-1.3, 1.3])
      all.add(
        new T.CylinderGeometry(0.045, 0.06, 4.5, 10),
        { tint: "#2a2438", metal: 0.6, shine: 0.3 },
        [x, 2.25, -0.93],
        0.008,
        still,
      );
    RINGS.forEach((r, i) => {
      const light = rgb(LIGHTS[i] ?? "#fff");
      const none = [0, 0, 0];
      const part = [i, i];
      all.add(new T.TorusGeometry(r, 0.042, 8, 72), paint, [0, HIGH, 0], 0.008, {
        part,
        hue: rgb("#7a5038"),
        light: none,
      });
      all.add(new T.TorusGeometry(r - 0.04, 0.012, 5, 72), paint, [0, HIGH, 0], 0, {
        part,
        hue: rgb("#201c30"),
        light,
      });
    });
    BALLS.forEach((ring, i) => {
      all.add(new T.SphereGeometry(0.078, 16, 12), paint, [0, HIGH, 0], 0.007, {
        part: [RINGS.length + i, ring],
        hue: rgb("#d9d5ea"),
        light: rgb(LIGHTS[ring] ?? "#fff"),
      });
    });
    const rings = all.build();

    const balls = HEART.map(([x, y, z], i) => {
      const g = new T.SphereGeometry(0.115, 18, 14).translate(x, y, z);
      const c = rgb(i % 2 ? "#ff8aa8" : "#b7a4ff");
      const { count } = g.getAttribute("position");
      const hues = new Float32Array(count * 3).map((_, k) => c[k % 3] as number);
      return g.setAttribute("hue", new T.BufferAttribute(hues, 3));
    });
    this.#heart = kit.pane(
      mergeGeometries(balls),
      "varying vec3 vHue;void main(){vec3 n=normalize(vN),V=normalize(cameraPosition-vP),R=reflect(-V,n),t=vHue;float f=1.-max(0.,dot(n,V));vec3 c=t*(.35+.5*smoothstep(-.3,.6,n.y))+t*pow(f,1.6)*(.6+1.2*near);c+=smoothstep(.88,.93,dot(R,normalize(vec3(-.45,.72,.52))))*.9;c+=t*near*.35*(.8+.2*sin(time*5.));gl_FragColor=vec4(mix(c,vec3(.08,.05,.13),smoothstep(.93,.99,f)),1.);}",
      { near: this.#near },
      {
        vertexShader:
          "attribute vec3 hue;varying vec3 vP,vO,vN,vHue;varying vec2 vU;void main(){vHue=hue;vO=position;vU=uv;vN=mat3(modelMatrix)*normal;vec4 w=modelMatrix*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}",
      },
    );
    this.#way = kit.pane(
      new T.CircleGeometry(1.12, 48),
      `${Far.glsl}void main(){float r=length(vO.xy)/1.12,a=atan(vO.y,vO.x),k=clamp((load-.30)/.7,0.,1.),f=fbm(vec2(a*1.6+time*.3,r*4.-time*.6)),sw=fbm(vO.xy*2.6+vec2(sin(time*.4),time*.25)),edge=k*1.35,show=smoothstep(edge,edge-.26,r+.35*(f-.5));vec3 e=mix(glow,vec3(.45,.85,1.),sw),c=mix(e*(.9+.5*sw),see(vec2(0.)),smoothstep(0.,.8,show));gl_FragColor=vec4(c+e*smoothstep(.80,1.,r)*.5,show);}`,
      { ...far.uniforms, load: this.#load, glow: { value: colour("#c08cff") } },
      { transparent: true, depthWrite: false },
    );
    this.#way.renderOrder = 3;
    this.#spill = kit.spill(0.95, 4, "#c9a2ff");
    this.#spill.mesh.position.z = 0.6;
    this.#dust = kit.sparks(
      120,
      (i, t) => {
        const q = (t * (0.18 + 0.2 * chance(i, 2)) + chance(i)) % 1;
        const a = chance(i, 3) * TURN + q * 3;
        const r = 1.9 * (1 - q) + 0.2;
        const much = this.#near.value * Math.sin(q * Math.PI) * (0.2 + 0.8 * this.#load.value);
        return [Math.cos(a) * r, HIGH + Math.sin(a) * r, 0.15 + 0.5 * (1 - q) * (chance(i, 4) - 0.3), much];
      },
      "#e2c8ff",
      0.04,
    );
    this.group.add(
      rings,
      at(this.#heart, 0, HIGH, 0),
      at(this.#way, 0, HIGH, 0),
      at(contact(3.1, 2.9), 0, 0.012, 0),
      this.#spill.mesh,
      this.#dust.mesh,
    );
  }
  step({ t, dt, near, load, calm, pixels }: Show) {
    this.#near.value = near;
    this.#load.value = load;
    const now = calm ? 0 : t;
    if (!calm) this.#runs += dt * (0.55 + 0.6 * near);
    RINGS.forEach((_, i) => {
      // It locks into the ring that all of them make in the end, on the shortest way.
      const lock = soft(0.12 + i * 0.26, 0.3 + i * 0.26, load);
      const free = (v: number) => v + (Math.round(v / Math.PI) * Math.PI - v) * lock;
      const rx = ([1.15, -0.72, 0.55][i] ?? 0) + now * 0.06;
      const ry = ([0.45, -1.05, 1.25][i] ?? 0) + now * 0.2 * (i % 2 ? -1 : 1);
      turned.makeRotationFromEuler(turn.set(free(rx), free(ry), 0));
      this.#parts.value[i]?.copy(UP).multiply(turned).multiply(DOWN);
      this.#on.value[i] = 0.1 + 0.35 * near + 0.3 * lock;
    });
    const seen = [0, 0, 0];
    BALLS.forEach((ring, i) => {
      const nth = seen[ring] ?? 0;
      seen[ring] = nth + 1;
      const a = this.#runs * (ring % 2 ? -1 : 1) + (nth / (ring + 1)) * TURN + ring;
      const r = RINGS[ring] ?? 1;
      this.#parts.value[RINGS.length + i]
        ?.copy(this.#parts.value[ring] as T.Matrix4)
        .multiply(turned.makeTranslation(Math.cos(a) * r, Math.sin(a) * r, 0));
    });
    const k = 1 - soft(0.28, 0.62, load);
    this.#heart.visible = k > 0.01;
    this.#heart.scale.setScalar(Math.max(0.001, k));
    this.#heart.rotation.y = now * 0.5;
    this.#way.visible = load > 0.3;
    this.#spill.power = 0.06 * near + 0.55 * load;
    this.#dust.step(t, pixels, !calm && near > 0.02);
  }
}
const turn = new T.Euler();
const turned = new T.Matrix4();
const [UP, DOWN] = [
  new T.Matrix4().makeTranslation(0, HIGH, 0),
  new T.Matrix4().makeTranslation(0, -HIGH, 0),
];

export const kind: WayKind = {
  pictures: ["slab"],
  light: "#b9a2ea",
  hole: [HIGH, 1.12],
  stand: [-0.85, 2.3],
  tall: { from: [-0.14, 2.05, 6.8], to: [0, 1.5, 0], fov: 60 },
  wide: { from: [-0.4, 1.9, 5.6], to: [0, 1.5, -0.5], fov: 46 },
  beyond: 3.4,
  least: 4.2,
  stops: [[0, 0, 0.95, 0.95, 3.2]],
  round: 1.1,
  sign: [0, -0.55, -0.85],
  step: (k, [x, z]) => {
    const far = z + (-3.4 - z) * k;
    return { x: x * (1 - soft(0, 0.45, k)), y: 0.62 * soft(1.2, 0.5, far) * soft(-1.3, -0.5, far), z: far };
  },
  build: (kit, far) => new Atom(kit, far),
};
