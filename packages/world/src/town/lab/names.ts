import * as T from "three";
import { type Piece, pieces } from "./elements";

export type Called = "water" | "carbon" | "oxygen" | "nitrogen" | "gold" | "rust" | "H" | "O" | "C";
/** A name that is asked for: where, how wide the thing is, how much of the name is there, and how high the thing is. */
export interface Tag {
  /** One of these, or any formula. */
  name: Called | (string & {});
  at: T.Vector3;
  far: number;
  show: number;
  up?: number;
  /** Not beside it but on it, or this much above its middle. */
  over?: number;
  /** How high a letter stands, in points of the page. Without it that follows from how far the thing is. */
  high?: number;
}
/** What each is made of. */
const NAMES: Record<Called, string> = {
  water: "H2O",
  carbon: "CO2",
  oxygen: "O2",
  nitrogen: "N2",
  gold: "Au",
  rust: "Fe2O3",
  H: "H",
  O: "O",
  C: "C",
};
const UP = new T.Vector3(0, 1, 0);
/** Wide enough for one material. A mixture has more letters, and its picture is wider. */
const WIDE = 256;
/** A name as a picture, and how wide that and its letters are next to the picture of one material. */
const written = (name: string) => {
  const all = pieces((NAMES as Record<string, string>)[name] ?? name);
  const h = 96,
    c = Object.assign(document.createElement("canvas"), { width: WIDE, height: h }),
    x = c.getContext("2d") as CanvasRenderingContext2D,
    size = 58,
    font = (p: Piece) => `600 ${p.low ? size * 0.62 : size}px "Rubik Variable", sans-serif`;
  let long = 0;
  for (const p of all) {
    x.font = font(p);
    long += x.measureText(p.text).width;
  }
  const w = Math.max(WIDE, Math.ceil(long * 1.3));
  c.width = w;
  let q = (w - long) / 2;
  x.save();
  x.translate(w / 2, h / 2);
  x.scale(long * 0.86, h * 0.5);
  const g = x.createRadialGradient(0, 0, 0, 0, 0, 1);
  g.addColorStop(0, "rgba(8,12,22,.46)");
  g.addColorStop(0.55, "rgba(8,12,22,.22)");
  g.addColorStop(1, "rgba(8,12,22,0)");
  x.fillStyle = g;
  x.fillRect(-1, -1, 2, 2);
  x.restore();
  x.shadowColor = "rgba(8,12,22,.8)";
  x.shadowBlur = 9;
  for (const p of all) {
    x.font = font(p);
    x.fillStyle = p.colour ?? "#fff";
    x.fillText(p.text, q, h / 2 + 20 + (p.low ? 10 : 0));
    q += x.measureText(p.text).width;
  }
  const t = new T.CanvasTexture(c);
  t.minFilter = T.LinearMipmapLinearFilter;
  t.magFilter = T.LinearFilter;
  t.generateMipmaps = true;
  return { map: t, wide: w / WIDE, fills: long / WIDE };
};
/** A name beside a thing. No frame: white letters of the app over a soft shadow, each in the colour of its element. */
export class Name {
  readonly o: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #made: Partial<Record<string, ReturnType<typeof written>>> = {};
  constructor() {
    this.o = new T.Mesh(
      new T.PlaneGeometry(1, 96 / 256),
      new T.ShaderMaterial({
        transparent: true,
        depthTest: false,
        depthWrite: false,
        uniforms: { map: { value: null }, show: { value: 0 }, wide: { value: 1 } },
        vertexShader:
          "uniform float wide;varying vec2 q;void main(){q=uv;vec4 p=modelViewMatrix*vec4(0.,0.,0.,1.);p.xy+=position.xy*vec2(wide,1.)*length(modelMatrix[0].xyz);gl_Position=projectionMatrix*p;}",
        fragmentShader:
          "uniform sampler2D map;uniform float show;varying vec2 q;void main(){vec4 c=texture2D(map,q);gl_FragColor=vec4(c.rgb,c.a*show);}",
      }),
    );
    this.o.renderOrder = 12;
    this.o.frustumCulled = false;
    this.o.visible = false;
  }
  /**
   * Beside a thing: `at` is its middle, `far` how wide it is, `right` where the right of the picture is, and `tall` how
   * many pixels of the page the picture has. It is never smaller than can be read.
   */
  set(
    { name, at, far, show, up = far, over, high }: Tag,
    right: T.Vector3,
    cam: T.PerspectiveCamera,
    tall: number,
  ) {
    this.o.visible = show > 0.01;
    if (!this.o.visible) return;
    const made = this.#made[name] ?? written(name);
    this.#made[name] = made;
    const { map, wide, fills } = made;
    const u = this.o.material.uniforms as Record<"map" | "show" | "wide", T.IUniform>;
    const d = at.distanceTo(cam.position),
      metre = tall / (2 * d * Math.tan((cam.fov * Math.PI) / 360)), // points of the screen to a metre there
      // how high the letters stand
      size = high ? high / metre : Math.min(Math.max(0.27, 15 / metre), Math.max(tall * 0.05, 15) / metre);
    u.map.value = map;
    u.show.value = show;
    u.wide.value = wide;
    this.o.scale.setScalar(size * (256 / 42));
    if (over !== undefined) {
      this.o.position.copy(at).addScaledVector(UP, over);
      // Of a thing that the edge of the picture cuts, the name is still whole.
      const x = new T.Vector3().copy(this.o.position).project(cam).x;
      const wing = d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect;
      const most = 0.95 - (this.o.scale.x * 0.5 * fills) / wing;
      if (Math.abs(x) > most && Math.abs(x) < 1.25)
        this.o.position.addScaledVector(right, (Math.sign(x) * most - x) * wing);
      return;
    }
    const half = this.o.scale.x * 0.5 * fills;
    // a long name begins where a short one does, and never covers the thing itself
    this.o.position.copy(at).addScaledVector(right, far + Math.max(size * 1.25, half + size * 0.2));
    // a name is always whole in the picture: where there is no room beside the thing it stands over it
    const end = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x;
    if (end > 0.95) {
      this.o.position.copy(at).addScaledVector(UP, up + size * 0.9);
      const over = new T.Vector3().copy(this.o.position).addScaledVector(right, half).project(cam).x - 0.95;
      if (over > 0)
        this.o.position.addScaledVector(right, -over * d * Math.tan((cam.fov * Math.PI) / 360) * cam.aspect);
    }
  }
  dispose() {
    for (const made of Object.values(this.#made)) made?.map.dispose();
  }
}

/** The letters of a material in a place: `key` says which thing they belong to, so that they come and go gently. */
export interface Letters extends Omit<Tag, "show" | "far"> {
  key: string;
  far?: number;
}
/** Seconds until letters are there, or gone. */
const COMES = 0.35;
/** So near, in metres, letters stand on each other. */
const NEAR = 0.8;
const near = (a: Letters, b: Letters) =>
  Math.hypot(a.at.x - b.at.x, a.at.y + (a.over ?? 0) - b.at.y - (b.over ?? 0), a.at.z - b.at.z) < NEAR;
/** The letters over the materials of a place that isn't the street of chemistry. Nothing is drawn while there are none. */
export class NameSet {
  readonly group = new T.Group();
  readonly #all: { name: Name; of: Letters | null; show: number }[];
  readonly #right = new T.Vector3();
  constructor(most: number) {
    this.#all = Array.from({ length: most }, () => ({ name: new Name(), of: null, show: 0 }));
    this.group.add(...this.#all.map((n) => n.name.o));
  }
  step(dt: number, want: readonly Letters[], cam: T.PerspectiveCamera, tall: number, calm: boolean) {
    this.#right.setFromMatrixColumn(cam.matrixWorld, 0);
    for (const n of this.#all) {
      const now = want.find((w) => w.key === n.of?.key && w.name === n.of.name);
      if (now) n.of = now;
      n.show = calm ? Number(!!now) : Math.min(1, Math.max(0, n.show + (now ? dt : -dt) / COMES));
      if (!now && n.show === 0) n.of = null;
    }
    for (const w of want) {
      if (this.#all.some((n) => n.of?.key === w.key && n.of.name === w.name)) continue;
      // Letters never come over others: those that go there are gone first.
      if (this.#all.some((n) => n.of && !want.includes(n.of) && near(n.of, w))) continue;
      const free = this.#all.find((n) => !n.of);
      if (!free) break;
      free.of = w;
      free.show = calm ? 1 : 0;
    }
    for (const { name, of, show } of this.#all)
      if (of) name.set({ far: 0, ...of, show }, this.#right, cam, tall);
      else name.o.visible = false;
  }
  dispose() {
    for (const n of this.#all) n.name.dispose();
  }
}
