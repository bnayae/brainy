import * as T from "three";
import { beam, Country, ease, picture, type Sheet, type Spot, type Stand, texture } from "../country";
import type { Lit, Ways } from "../inside";
import { Dive } from "../sea/dive";
import type { Look } from "../solid";
import { Flame } from "./flame";
import { cut, Hull } from "./hull";
import { type Close, close } from "./near";
import { Steam } from "./steam";

const files = {
  tall: picture("inlet/far-tall"),
  wide: picture("inlet/far-wide"),
  floor: picture("inlet/floor"),
  left: picture("inlet/left"),
  right: picture("inlet/right"),
  who: picture("inlet/who"),
  cedar: picture("inlet/cedar"),
  tree: picture("inlet/tree"),
  stones: picture("inlet/stones"),
  planks: picture("sea/floor"),
  whale: picture("sea/grey-whale"),
} as const;

export type Work = "stones" | "sun" | "hammer" | "cover" | "stir" | "fan";
export interface InletSight {
  /** One goes to the trees now, to look at them. */
  goes?: boolean;
  near?: Close | null;
  /** What one does at the canoe now. */
  works?: Work | null;
  /** The hot stones are in the water already, and the steam rises. */
  steams?: boolean;
  /** The mats lie over it. */
  covered?: boolean;
  /** It opens now, or is open. */
  opens?: boolean;
  /** It is on the water. */
  floats?: boolean;
}
const places = {
  far: {
    tall: { at: [0, 3.35, -12], wide: 9.6 },
    wide: { at: [0, 3.35, -12], wide: 25.6 },
  },
  left: {
    tall: { at: [-3.15, -0.35, -4.2], high: 5.6 },
    wide: { at: [-4.5, -0.35, -2.6], high: 4.2 },
  },
  right: {
    tall: { at: [2.75, -0.3, -4], high: 3.6 },
    wide: { at: [4.55, -0.35, -2.6], high: 3.7 },
  },
  who: {
    tall: { at: [-1.24, 0, -0.9], high: 1.7 },
    wide: { at: [-2.1, 0, -0.9], high: 1.7 },
  },
  ground: { color: "#f2efe6", times: [6.4, 3.4] },
} as const;
/** The canoe on its trestles: its middle, half of its length, and how it is turned. */
const LIES: Ways<{ at: Spot; half: number; turn: number }> = {
  tall: { at: [0.42, 0.86, -1.72], half: 1.2, turn: 0.2 },
  wide: { at: [0.5, 0.84, -1.72], half: 1.6, turn: 0.16 },
};
/** Where it floats in the end, with its middle on the water of the painting, and where the whale comes up behind it. */
const FLOATS: Ways<{ at: Spot; turn: number }> = {
  tall: { at: [0.35, 0.1, -8.6], turn: 0.24 },
  wide: { at: [0.5, 0.1, -8.6], turn: 0.24 },
};
const WHALE: Ways<{ at: Spot; size: number }> = {
  tall: { at: [-0.55, 0.3, -11.4], size: 0.36 },
  wide: { at: [-3, 0.3, -11.4], size: 0.42 },
};
const FIRE: Ways<Spot> = { tall: [-0.46, 0, -0.42], wide: [-1.15, 0, -0.35] };
const LOOKS: Ways<Stand> = {
  tall: { at: [-0.5, -0.2], to: [-2.4, -4] },
  wide: { at: [-1.1, 0.1], to: [-3.6, -2.6] },
};
/** So far before the canoe one stands at work. */
const REACH = 0.62;
const WOOD: Look = { color: "#e9c19a", shade: "#8c7a96", shine: 0 };
const STONE: Look = { color: "#8d8b96", shade: "#6a6484", shine: 0.12 };
const HOT: Look = { color: "#ff9146", shade: "#e2542c", shine: 0.3 };
const COAL: Look = { color: "#6b4a3c", shade: "#5c4050", shine: 0 };
const TOOL: Look = { color: "#d99a5b", shade: "#9a6a72", shine: 0.1 };
/** Half of its length is 1 in all of this: how high the water in it stands, and where one puts the stones. */
const WATER = 0.135;
const PUTS = [0.1, -0.24, 0.42] as const;
/** Seconds of the work: one walks there, takes the tool, and begins. */
const WORK = { from: 0.7, has: 1.1, begins: 1.5 } as const;
const DIP = 1.45;
const OPENS = { begins: 1.3, long: 3.4 } as const;
const LAUNCH = 3.4;
const LONG = 40;
const UP = new T.Vector3(0, 1, 0);

/** Half as wide as the water is at `s`, when it stands `high` in it. */
function inside(s: number, open: number, high: number): number {
  const { half, rim, keel } = cut(s, open);
  const low = keel + 0.039;
  if (high <= low) return 0;
  const c = Math.min(1, ((rim - high) / (rim - low)) ** (1 / (0.8 + open * 0.25)));
  return Math.max(0, half - 0.026) * Math.sqrt(1 - c * c) ** (0.72 + open * 0.2);
}
/** The mats: strips of cedar bark, one over and one under the other. */
function woven(): HTMLCanvasElement {
  const el = document.createElement("canvas");
  el.width = el.height = 256;
  const c = el.getContext("2d") as CanvasRenderingContext2D;
  const n = 8;
  const w = 256 / n;
  for (let y = 0; y < n; y++)
    for (let x = 0; x < n; x++) {
      const over = (x + y) % 2 === 0;
      const tone = 56 + ((x * 7 + y * 13) % 5) * 2.4;
      c.fillStyle = `hsl(${30 + ((x * 3 + y) % 4)} 44% ${over ? tone : tone - 9}%)`;
      c.fillRect(x * w, y * w, w, w);
      c.fillStyle = "rgba(255,236,196,.34)";
      if (over) c.fillRect(x * w, y * w + 4, w, 5);
      else c.fillRect(x * w + 4, y * w, 5, w);
      c.strokeStyle = "rgba(60,32,22,.75)";
      c.lineWidth = 2.4;
      c.strokeRect(x * w, y * w, w, w);
    }
  return el;
}
const waterFragment = `uniform float time,hot;uniform vec3 dim;varying vec2 v;void main(){float e=abs(v.y);float a=sin(v.x*38.+time*2.1+sin(v.y*3.+time))*sin(v.y*5.-time*1.3+v.x*9.);
 vec3 c=mix(vec3(.11,.3,.36),vec3(.3,.56,.6),.5+.5*a);c+=vec3(.5,.6,.6)*smoothstep(.72,.95,a);c=mix(c,vec3(.8,.93,.95),smoothstep(.82,1.,e)*.5);c+=vec3(.5,.2,.05)*hot;gl_FragColor=vec4(c*dim,1.);
 #include <colorspace_fragment>
}`;
const plainVertex =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";

/**
 * The west coast of Canada. A canoe has been carved out of one cedar, and a woman of the Nuu-chah-nulth opens it with water,
 * hot stones and steam.
 */
export class Inlet extends Country<typeof files> {
  readonly behind = "#9fc3d8";
  readonly light: Lit = { sun: "#fff6e4", shade: "#8ea0bd", edge: "#f2fbff", from: [-0.45, 0.8, 0.5] };
  protected readonly who = "builder";
  readonly #canoe = new T.Group();
  readonly #trestles = new T.Group();
  readonly #tongs = new T.Group();
  readonly #mallet = new T.Group();
  readonly #paddle = new T.Group();
  readonly #held = new T.Group();
  readonly #sunk = new T.Group();
  readonly #fire = new T.Group();
  #hull: Hull | null = null;
  #water: T.Mesh<T.BufferGeometry, T.ShaderMaterial> | null = null;
  #mat: T.Mesh<T.BufferGeometry, T.MeshBasicMaterial> | null = null;
  #steam: Steam | null = null;
  #flame: Flame | null = null;
  #dive: Dive | null = null;
  #glow: Sheet | null = null;
  #sun: Sheet | null = null;
  #sight: InletSight | null = null;
  /** For how long one works already, or it opens, in seconds. */
  #gone = 0;
  #done = 0;
  #open = 0;
  /** From 0 to 1: how much steam there is, how wet the wood, how far the mats lie over it, and how far it is on its way. */
  #heat = 0;
  #wet = 0;
  #over = 0;
  #sails = 0;
  #shake = 0;

  constructor(signal: AbortSignal, calm: boolean) {
    super(signal, calm, files, places);
  }
  static files = () => Object.values(files);
  protected around() {
    const s = this.#sight;
    const to = s?.works || s?.opens || s?.near ? "beside" : "child";
    return { works: to === "child", to } as const;
  }
  override stand(tall: boolean): Stand | null {
    const s = this.#sight;
    const now = tall ? "tall" : "wide";
    if (s?.goes) return LOOKS[now];
    if (!s?.works && !(s?.opens && this.#open < 1)) return null;
    const { at } = LIES[now];
    return { at: [at[0] + 0.1, at[2] + REACH + 0.34], to: [at[0], at[2]] };
  }
  show(sight: InletSight) {
    const was = this.#sight;
    this.#sight = sight;
    if (was?.works !== sight.works || !!was?.opens !== !!sight.opens) this.#gone = this.#done = 0;
    if (was && !(was.opens && !sight.opens)) return;
    // Whoever finds this place again in the middle finds all as it was.
    this.#open = sight.opens || sight.floats ? 1 : 0;
    this.#heat = this.#wet = sight.steams ? 1 : 0;
    this.#over = sight.covered ? 1 : 0;
    this.#sails = sight.floats ? 1 : 0;
  }

  protected furnish() {
    const cedar = this.tex.cedar as T.Texture;
    this.#hull = this.own(new Hull(cedar, this.sun, this.solids.dim));
    this.#canoe.add(this.#hull.group);
    this.#wets();
    this.#mats();
    this.#stands();
    this.#tools();
    this.#burns();
    this.#steam = this.own(new Steam(this.solids.dim, 7));
    this.#dive = this.own(new Dive(this.tex.whale as T.Texture, this.sun));
    this.group.add(this.#canoe, this.#steam.mesh, this.#dive.group);
  }
  #wets() {
    const g = this.own(new T.BufferGeometry());
    const uv: number[] = [];
    const index: number[] = [];
    for (let i = 0; i <= LONG; i++) {
      uv.push(i / LONG, -1, i / LONG, 1);
      if (i) index.push(i * 2 - 2, i * 2 - 1, i * 2, i * 2, i * 2 - 1, i * 2 + 1);
    }
    g.setAttribute("position", new T.BufferAttribute(new Float32Array((LONG + 1) * 6), 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setIndex(index);
    const m = this.own(
      new T.ShaderMaterial({
        side: T.DoubleSide,
        uniforms: { time: { value: 0 }, hot: { value: 0 }, dim: { value: this.solids.dim } },
        vertexShader: plainVertex,
        fragmentShader: waterFragment,
      }),
    );
    this.#water = new T.Mesh(g, m);
    this.#water.frustumCulled = false;
    this.#canoe.add(this.#water, this.#sunk);
    for (const s of PUTS)
      this.solids.add(
        this.#sunk,
        new T.IcosahedronGeometry(0.05, 1),
        STONE,
        [[s * 0.94, WATER - 0.005, 0]],
        0.005,
      );
  }
  /** One mat after the other is laid over it, from one end to the other. */
  #mats() {
    const g = this.own(new T.PlaneGeometry(1, 1, LONG, 10));
    const map = this.own(texture(woven()));
    map.wrapS = map.wrapT = T.RepeatWrapping;
    map.repeat.set(9, 2.4);
    this.#mat = new T.Mesh(
      g,
      this.own(new T.MeshBasicMaterial({ map, side: T.DoubleSide, vertexColors: true })),
    );
    const many = g.getAttribute("position").count;
    g.setAttribute("color", new T.BufferAttribute(new Float32Array(many * 3).fill(1), 3));
    this.#mat.frustumCulled = false;
    this.#mat.visible = false;
    this.#canoe.add(this.#mat);
  }
  /** Two trestles of beams, each with two pairs of legs. */
  #stands() {
    const wood = this.own((this.tex.planks as T.Texture).clone());
    wood.wrapS = T.RepeatWrapping;
    wood.wrapT = T.MirroredRepeatWrapping;
    wood.needsUpdate = true;
    const look = { ...WOOD, map: wood };
    const add = (g: T.BufferGeometry, at: readonly Spot[]) =>
      this.solids.add(this.#trestles, g, look, at, 0.01);
    const x = 0.5;
    add(beam(0.085, 0.07, 0.72, 0.72), [[-x, -0.03, 0], [x, -0.03, 0]]); // biome-ignore format: two and two
    for (const way of [-1, 1]) {
      const leg = beam(0.06, 0.9, 0.06)
        .translate(0, -0.45, 0)
        .rotateX(-way * 0.2);
      add(leg, [[-x, -0.05, way * 0.24], [x, -0.05, way * 0.24]]); // biome-ignore format: two and two
    }
    add(beam(0.04, 0.045, 0.62, 0.62), [[-x, -0.5, 0], [x, -0.5, 0]]); // biome-ignore format: two and two
    this.group.add(this.#trestles);
  }
  #tools() {
    const add = (to: T.Object3D, g: T.BufferGeometry, look: Look, at: Spot = [0, 0, 0]) =>
      this.solids.add(to, g, look, [at], 0.006);
    // Each begins at nought with the end that works, and goes up from there.
    for (const way of [-1, 1]) {
      const arm = new T.BoxGeometry(0.02, 0.74, 0.034).translate(0, 0.37, 0).rotateZ(-way * 0.075);
      add(this.#tongs, arm, TOOL, [way * 0.058, -0.02, 0]);
    }
    add(this.#held, new T.IcosahedronGeometry(0.06, 1), HOT);
    this.#tongs.add(this.#held);
    add(
      this.#mallet,
      new T.CylinderGeometry(0.062, 0.062, 0.19, 20).rotateX(Math.PI / 2),
      TOOL,
      [0, 0.062, 0],
    );
    add(this.#mallet, new T.CylinderGeometry(0.017, 0.02, 0.5, 12), WOOD, [0, 0.36, 0]);
    const blade = new T.SphereGeometry(0.5, 20, 12).scale(0.17, 0.52, 0.03);
    add(this.#paddle, blade, TOOL, [0, 0.24, 0]);
    add(this.#paddle, new T.CylinderGeometry(0.019, 0.021, 0.72, 12), WOOD, [0, 0.78, 0]);
    for (const g of [this.#tongs, this.#mallet, this.#paddle]) {
      g.visible = false;
      this.group.add(g);
    }
  }
  /** A fire beside her, and the stones get hot in it. */
  #burns() {
    const f = this.#fire;
    const ring = Array.from({ length: 8 }, (_, i): Spot => {
      const a = (i / 8) * Math.PI * 2 + 0.2;
      return [Math.cos(a) * 0.25, 0.035, Math.sin(a) * 0.19];
    });
    this.solids.add(f, new T.IcosahedronGeometry(0.068, 1).scale(1, 0.8, 1), STONE, ring, 0.007);
    for (const [a, x, z] of [
      [0.5, 0, 0.02],
      [-0.7, 0.02, -0.03],
      [1.5, -0.02, 0],
    ] as const)
      this.solids.add(
        f,
        new T.CylinderGeometry(0.026, 0.03, 0.34, 10).rotateZ(Math.PI / 2).rotateY(a),
        COAL,
        [[x, 0.05, z]],
        0.006,
      );
    this.solids.add(
      f,
      new T.IcosahedronGeometry(0.055, 1),
      HOT,
      [[-0.07, 0.1, 0.06], [0.06, 0.1, 0.08], [0, 0.11, -0.03]], // biome-ignore format: three of them
      0.006,
    );
    this.#flame = this.own(new Flame(3));
    this.#flame.mesh.scale.set(0.42, 0.5, 1);
    this.#flame.mesh.position.set(0, 0.05, -0.02);
    const el = document.createElement("canvas");
    el.width = el.height = 128;
    const c = el.getContext("2d") as CanvasRenderingContext2D;
    const light = c.createRadialGradient(64, 64, 0, 64, 64, 64);
    light.addColorStop(0, "rgba(255,190,96,.8)");
    light.addColorStop(0.4, "rgba(255,140,50,.26)");
    light.addColorStop(1, "rgba(255,120,30,0)");
    c.fillStyle = light;
    c.fillRect(0, 0, 128, 128);
    const shine = this.own(texture(el));
    const sheet = (order: number) => {
      const m = this.sheet(1, 1, order);
      m.material.map = shine;
      m.material.blending = T.AdditiveBlending;
      return m;
    };
    this.#glow = sheet(4);
    this.#glow.position.set(0, 0.2, 0.05);
    this.#sun = sheet(6);
    this.#sun.visible = false;
    f.add(this.#flame.mesh, this.#glow, this.shadow(0, 0, 0.9, 0.5));
    this.group.add(f, this.#sun);
  }
  protected settle(tall: boolean) {
    const now = tall ? "tall" : "wide";
    const { at, half, turn } = LIES[now];
    this.#canoe.scale.setScalar(half);
    this.#trestles.position.set(...at);
    this.#trestles.rotation.y = turn;
    this.#trestles.scale.set(half, 1, 1);
    this.#fire.position.set(...FIRE[now]);
    this.#sun?.position.set(at[0], at[1] + 0.5, at[2] + 0.5);
    this.#sun?.scale.set(half * 2.6, 1.9, 1);
    const w = WHALE[now];
    this.#dive?.group.position.set(...w.at);
    this.#dive?.group.scale.setScalar(w.size);
  }

  /** A point of the canoe, in the room: along it, up, and to its side. */
  #at(s: number, y: number, z: number): T.Vector3 {
    return new T.Vector3(s * 0.94, y, z).applyMatrix4(this.#canoe.matrix);
  }
  protected goes(dt: number, time: number) {
    const s = this.#sight;
    this.#lies(dt, time);
    this.#works(dt, time);
    this.#rises(dt, s);
    this.#flame?.step(this.calm ? 1.3 : time);
    const flicker = this.calm ? 1 : 1 + 0.06 * Math.sin(time * 11) + 0.05 * Math.sin(time * 27);
    this.#glow?.scale.setScalar(1.15 * flicker);
    // The whale that one followed all the way comes by. It waits for the canoe to be out there.
    this.#dive?.step(dt, time + 9, this.calm);
    this.glimpse(dt, s?.near ?? null, () =>
      close(s?.near as Close, this.tex as Record<"tree" | "stones" | "left" | "right", T.Texture>),
    );
  }
  #lies(dt: number, time: number) {
    const s = this.#sight;
    const now = this.tall ? "tall" : "wide";
    const to = (was: number, goal: number, takes: number) => {
      const k = this.calm ? 1 : dt / takes;
      return was + Math.max(-k, Math.min(k, goal - was));
    };
    this.#sails = to(this.#sails, s?.floats ? 1 : 0, LAUNCH);
    const { at, turn, half } = LIES[now];
    const out = FLOATS[now];
    const k = this.#sails;
    const [down, away, swims] = [ease(k / 0.3), ease((k - 0.1) / 0.8), ease((k - 0.72) / 0.28)];
    const c = this.#canoe;
    c.position.set(
      at[0] + (out.at[0] - at[0]) * away,
      at[1] + (0.03 - at[1]) * down + (out.at[1] - 0.03) * away,
      at[2] + (out.at[2] - at[2]) * away,
    );
    // It goes into the water with its bow ahead, and lies across there.
    c.rotation.set(0, turn + 1.1 * ease(k / 0.3) * (1 - ease((k - 0.5) / 0.5)) + (out.turn - turn) * away, 0);
    if (!this.calm && swims > 0) {
      c.position.y += swims * 0.035 * Math.sin(time * 1.1);
      c.rotation.x = swims * 0.05 * Math.sin(time * 0.9 + 1);
      c.rotation.z = swims * 0.02 * Math.sin(time * 1.1 + 0.6);
    }
    this.#shake = Math.max(0, this.#shake - dt * 4);
    if (!this.calm) c.rotation.x += Math.sin(this.#shake * 16) * this.#shake * 0.02;
    c.updateMatrix();
    const hull = this.#hull;
    const open = ease(this.#open);
    this.#wet = to(this.#wet, this.#heat > 0.5 ? 1 : 0, 2.5);
    // On the water, what is under it isn't seen.
    hull?.set({ open, wet: this.#wet, water: k > 0.6 ? out.at[1] + 0.075 * half : -9 });
    const w = this.#water;
    if (w) {
      w.visible = this.#sails < 0.02;
      this.#sunk.visible = w.visible && this.#heat > 0.4;
      w.material.uniforms.time = { value: this.calm ? 1 : time };
      this.#fills(w.geometry, open);
    }
    this.#over = to(this.#over, s?.covered ? 1 : 0, s?.covered ? 2.2 : 0.8);
    this.#covers(open);
  }
  #fills(g: T.BufferGeometry, open: number) {
    const at = g.getAttribute("position") as T.BufferAttribute;
    for (let i = 0; i <= LONG; i++) {
      const s = (i / LONG) * 2 - 1;
      const wide = inside(s, open, WATER);
      at.setXYZ(i * 2, s * 0.94, WATER, -wide);
      at.setXYZ(i * 2 + 1, s * 0.94, WATER, wide);
    }
    at.needsUpdate = true;
  }
  #covers(open: number) {
    const m = this.#mat;
    if (!m) return;
    m.visible = this.#over > 0.01;
    if (!m.visible) return;
    const g = m.geometry;
    const [at, tone] = [g.getAttribute("position"), g.getAttribute("color")] as [
      T.BufferAttribute,
      T.BufferAttribute,
    ];
    const reach = ease(this.#over);
    for (let j = 0; j <= 10; j++)
      for (let i = 0; i <= LONG; i++) {
        const n = j * (LONG + 1) + i;
        const s = -0.86 + (i / LONG) * 1.72 * reach;
        const q = (j / 10) * 2 - 1;
        const { half, rim } = cut(s, open);
        const far = Math.abs(q);
        const wide = half + 0.05;
        // It lies over the two rims, hangs down a little at its sides, and is never quite flat.
        const fall = Math.max(0, far - 0.72) / 0.28;
        const z = Math.sign(q) * wide * Math.min(1.08, far / 0.72);
        const y = rim + 0.016 + 0.035 * (1 - Math.min(1, far / 0.72) ** 2) - fall * fall * 0.12;
        at.setXYZ(n, s * 0.94, y + 0.006 * Math.sin(s * 31) * (1 - far), z);
        const light = (q > 0 ? 0.96 : 0.84) - fall * 0.34 - 0.06 * Math.sin(s * 24);
        tone.setXYZ(n, light, light * 0.97, light * (0.94 + fall * 0.1));
      }
    at.needsUpdate = tone.needsUpdate = true;
  }
  /** The steam comes out of all of it, or, when it is covered, only out of its edges. */
  #rises(dt: number, s: InletSight | null) {
    const steam = this.#steam;
    if (!steam) return;
    const on = s?.steams || (s?.works === "stones" && this.#done > 0);
    const k = this.calm ? 1 : dt / (on ? 1.6 : 0.9);
    this.#heat += Math.max(-k, Math.min(k, (on ? 1 : 0) - this.#heat));
    if (this.#water) this.#water.material.uniforms.hot = { value: 0.1 * this.#heat };
    if (this.calm) return;
    const luck = (a: number, b: number) => a + Math.random() * (b - a);
    const open = ease(this.#open);
    const shut = this.#over > 0.6;
    const blown = s?.works === "fan" && this.#gone > WORK.begins ? 1 : 0;
    const many = this.#heat * (this.#sails > 0 ? 0 : shut ? 9 : 17);
    steam.rises(dt, many, () => {
      const at = luck(-0.72, 0.72);
      const { half, rim } = cut(at, open);
      const from = shut
        ? this.#at(at, rim - 0.02, Math.sign(luck(-1, 1)) * (half + 0.06))
        : this.#at(at, WATER + 0.05, luck(-0.6, 0.6) * half);
      return {
        at: from,
        v: new T.Vector3(luck(-0.06, 0.06) + blown * luck(0.7, 1.3), luck(0.24, 0.5) * (shut ? 0.55 : 1), 0),
        size: luck(0.16, 0.3) * (shut ? 0.55 : 1),
        lives: luck(1.5, 2.8),
      };
    });
    // A thin smoke over the fire.
    if (Math.random() < dt * 1.6)
      steam.puff(
        this.#fire.position.clone().add(new T.Vector3(luck(-0.05, 0.05), 0.5, 0)),
        new T.Vector3(luck(-0.03, 0.06), 0.3, 0),
        0.1,
        2.2,
      );
    steam.step(dt);
  }
  /** Whoever plays does the work, with the tool in the hand. */
  #works(dt: number, time: number) {
    const s = this.#sight;
    for (const g of [this.#tongs, this.#mallet, this.#paddle]) g.visible = false;
    if (this.#sun) this.#sun.visible = false;
    const work = s?.works ?? null;
    if (s?.opens && this.#open < 1) return this.#pulls(dt);
    if (!work) return this.lets(dt);
    this.#gone += this.calm ? 9 : dt;
    // Whoever still walks there has nothing in their hands yet.
    if (!this.calm && this.#gone > WORK.from && !this.there) this.#gone = WORK.from;
    const t = this.#gone - WORK.begins;
    const takes = ease((this.#gone - WORK.from) / (WORK.has - WORK.from));
    if (work === "stones") return this.#dips(t, takes);
    if (work === "hammer") return this.#knocks(t, takes);
    if (work === "stir" || work === "fan") return this.#moves(t, takes, work === "fan");
    if (work === "cover") return this.#lays(takes);
    // In the sun one only waits.
    if (this.#sun) {
      this.#sun.visible = true;
      this.#sun.material.opacity = 0.55 * ease(t / 1.4) * (this.calm ? 1 : 0.9 + 0.1 * Math.sin(time * 2));
    }
    this.lets(dt);
  }
  /** One stone after the other out of the fire goes into the water. */
  #dips(t: number, takes: number) {
    const i = Math.min(PUTS.length - 1, Math.max(0, Math.floor(t / DIP)));
    const beat = t / DIP - i;
    const g = this.#tongs;
    g.visible = true;
    const over = this.#at(PUTS[i] as number, 0.52, 0.02);
    const into = this.#at(PUTS[i] as number, WATER + 0.02, 0.02);
    const { at } = LIES[this.tall ? "tall" : "wide"];
    const rest = new T.Vector3(at[0] + 0.62, 0.82, at[2] + 1.02);
    const go = t < 0 ? ease(1 + t / 0.5) * 0 : ease(beat / 0.34);
    const dip = ease((beat - 0.36) / 0.18) * (1 - ease((beat - 0.66) / 0.14));
    const back = ease((beat - 0.8) / 0.2) * (i < PUTS.length - 1 ? 1 : 0);
    g.position.copy(rest).lerp(over, go * (1 - back));
    g.position.lerp(into, dip);
    // They lean to whoever holds them.
    const along = new T.Vector3(0.2, 0.74, 0.64).normalize();
    g.quaternion.setFromUnitVectors(UP, along);
    if (beat > 0.56 && t > 0 && this.#done <= i) {
      this.#done = i + 1;
      this.#splash(into);
    }
    this.#held.visible = beat < 0.56 || (i < PUTS.length - 1 && beat > 0.9);
    this.#sunk.children.forEach((m, n) => {
      m.visible = (this.#sight?.steams ?? false) || Math.floor(n / 2) < this.#done;
    });
    this.holds("Right", g, takes, { at: [0, 0.6, 0], way: [0, -1, 0], palm: [-0.5, -0.2, 1], round: 0.03 });
  }
  #splash(at: T.Vector3) {
    if (this.calm) return;
    for (let n = 0; n < 11; n++)
      this.#steam?.puff(
        at.clone().add(new T.Vector3((Math.random() - 0.5) * 0.2, 0.02, (Math.random() - 0.5) * 0.1)),
        new T.Vector3((Math.random() - 0.5) * 0.5, 0.35 + Math.random() * 0.6, 0),
        0.16 + Math.random() * 0.14,
        1.3 + Math.random() * 1.1,
      );
  }
  /** It sounds, it shakes, and it stays as it is. */
  #knocks(t: number, takes: number) {
    const each = 0.85;
    const i = Math.min(3, Math.max(0, Math.floor(t / each)));
    const beat = t < 0 ? 0 : t / each - i;
    const last = t > each * 4;
    const lift = last ? 0.5 : beat < 0.5 ? ease(beat / 0.5) : 1 - ease((beat - 0.5) / 0.14) ** 2;
    if (!last && t > 0 && beat > 0.64 && this.#done <= i) {
      this.#done = i + 1;
      this.#shake = 1;
    }
    const g = this.#mallet;
    g.visible = true;
    const { half, rim } = cut(0.12, 0);
    const to = this.#at(0.12 + i * 0.05, rim - 0.06, half + 0.075);
    g.position.copy(to).add(new T.Vector3(0.04, 0.16, 0.2).multiplyScalar(lift));
    g.quaternion.setFromUnitVectors(UP, new T.Vector3(0.34, 0.12 + lift * 0.7, 0.8).normalize());
    this.holds("Right", g, takes, { at: [0, 0.5, 0], way: [0, -1, 0], palm: [-0.5, -0.2, 1], round: 0.02 });
  }
  /** Stirred, or fanned: the steam goes up and away all the more. */
  #moves(t: number, takes: number, fans: boolean) {
    const g = this.#paddle;
    g.visible = true;
    const a = Math.max(0, t) * (fans ? 5.2 : 3.4);
    const at = fans
      ? this.#at(-0.1 + 0.24 * Math.sin(a), 0.62, 0.02)
      : this.#at(0.1 + 0.2 * Math.cos(a), WATER - 0.03, 0.05 * Math.sin(a));
    g.position.copy(at);
    const way = fans ? new T.Vector3(0.3 - 0.2 * Math.sin(a), 0.42, 0.85) : new T.Vector3(0.16, 0.8, 0.58);
    g.quaternion.setFromUnitVectors(UP, way.normalize());
    if (fans) g.rotateY(0.9);
    const palm: Spot = [-0.5, -0.2, 1];
    this.holds("Right", g, takes, { at: [0, 1.02, 0], way: [0, -1, 0], palm, round: 0.022 });
    this.holds("Left", g, takes, { at: [0, 0.62, 0], way: [0, -1, 0], palm: [0.5, -0.2, 1], round: 0.022 });
  }
  /** The mat is drawn over it from its stern to its bow. */
  #lays(takes: number) {
    if (this.#sight) this.#sight.covered = this.#gone > WORK.begins;
    const end = -0.86 + 1.72 * ease(this.#over);
    const near = Math.max(-0.28, Math.min(0.4, end));
    const { half, rim } = cut(near, 0);
    this.#grasps(near, rim + 0.04, half + 0.04, takes * (1 - ease((this.#over - 0.8) / 0.2)));
  }
  /** Both hands at the near side of it, until it is open. */
  #pulls(dt: number) {
    this.#gone += this.calm ? 9 : dt;
    if (!this.calm && this.#gone > WORK.from && !this.there) this.#gone = WORK.from;
    this.#open = this.calm ? 1 : Math.min(1, Math.max(0, (this.#gone - OPENS.begins) / OPENS.long));
    const { half, rim } = cut(0.08, ease(this.#open));
    const holds = ease((this.#gone - WORK.from) / 0.5) * (1 - ease((this.#open - 0.92) / 0.08));
    this.#grasps(0.08, rim, half, holds);
  }
  #grasps(s: number, y: number, z: number, much: number) {
    const c = this.carry;
    if (!c) return;
    for (const [side, way] of [
      ["Left", -1],
      ["Right", 1],
    ] as const) {
      const h = this.load.hands[side];
      this.group.updateWorldMatrix(true, false);
      h.at.copy(this.group.localToWorld(this.#at(s + way * 0.17, y, z)));
      Object.assign(h, { much, rod: null, along: [0, -0.1, 1], palm: [0, -1, 0.2], round: 0.03 });
    }
    this.load.eyes = much > 0.5 ? this.load.hands.Right.at.clone() : null;
  }
}
