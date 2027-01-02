import * as T from "three";
import { type Air, Bird } from "../../birds/bird";
import { plumage } from "../../birds/plumage";
import { pieces } from "../../town/lab/elements";
import {
  Country,
  type Crop,
  cropped,
  ease,
  framed,
  ledgeOf,
  picture,
  type Sheet,
  type Spot,
  type Stand,
} from "../country";
import type { Lit, Ways } from "../inside";
import type { Look } from "../solid";
import { Scope } from "./scope";
import { type Band, bandOf, bands, bowl, HIGH, partOf, WALL } from "./wall";

const files = {
  tall: picture("canyon/far-tall"),
  wide: picture("canyon/far-wide"),
  floor: picture("canyon/floor"),
  left: picture("canyon/left"),
  right: picture("canyon/right"),
  who: picture("canyon/who"),
  plumage,
  planks: picture("sea/floor"),
  wall: picture("canyon/wall"),
  shell: picture("canyon/shell"),
  tracks: picture("canyon/tracks"),
  leaf: picture("canyon/leaf"),
  grains: picture("canyon/grains"),
  sea: picture("canyon/was-sea"),
  dunes: picture("canyon/was-dunes"),
  river: picture("canyon/was-river"),
} as const;

export type Layer = Exclude<Band, "base">;
export type Past = "sea" | "dunes" | "river";
/** What stayed in each of the layers. */
const stayed = { lime: "shell", sand: "tracks", mud: "leaf" } as const;
/** What one sees from near: the condor or the cliffs through the telescope, the bench, what the rocks are made of, what stayed in one of them, or a bowl of sand. */
export type Near = "condor" | "cliffs" | "bench" | "grains" | Layer | `bowl-${0 | 1 | 2}`;
export interface CanyonSight {
  /** One looks around, and the model of the wall still stands aside. */
  around?: boolean;
  /** One goes to the house now, to see what is there. */
  goes?: boolean;
  near?: Near | null;
  /** One holds the lens before this layer, and then sees what stayed there. */
  lens?: Layer | null;
  /** The layers come down one after the other, as they once did. */
  falls?: boolean;
  /** Which of them is meant: the others get darker. */
  lit?: Layer | null;
  /** What was here when it came to be. */
  was?: Past | null;
}
const places = {
  far: {
    tall: { at: [0, 3.45, -12], wide: 9.6 },
    wide: { at: [0, 3.35, -12], wide: 25.6 },
  },
  left: {
    tall: { at: [-3.7, -0.55, -4.2], high: 6.5 },
    wide: { at: [-4.4, -0.46, -2.6], high: 4.3 },
  },
  right: {
    tall: { at: [1.75, -0.4, -3.3], high: 3.9 },
    wide: { at: [4.3, -0.5, -2.4], high: 4.3 },
  },
  who: {
    tall: { at: [-1.2, 0, -0.86], high: 1.78 },
    wide: { at: [-2.25, 0, -0.86], high: 1.78 },
  },
  ground: { color: "#f6e3d6", times: [6.4, 3.4] },
} as const;
/** The model of the wall: the middle of it, and how wide its board is. */
const BOARD: Ways<{ at: Spot; wide: number }> = {
  tall: { at: [0.2, 1.84, -1.05], wide: 1.74 },
  wide: { at: [0.25, 1.82, -1.05], wide: 1.7 },
};
/** Where the condor goes its rounds: the middle of them, and half of its open wings. */
const ROUNDS: Ways<{ at: Spot; size: number }> = {
  tall: { at: [0.1, 3.5, -8.3], size: 0.72 },
  wide: { at: [2.9, 3.05, -8.3], size: 0.72 },
};
/** The evening over the canyon. */
const AIR: Air = { sky: "#c3a5b4", ground: "#e9a06c", far: "#d99a72" };
const LEANS = -0.1;
/** There it stands behind her, as long as nobody reads it. */
const ASIDE: Ways<Spot> = { tall: [-1.75, 1.84, -2.5], wide: [-3.3, 1.82, -2.1] };
/** Where one stands to look around, and what one looks at from there. */
const LOOKS: Ways<Stand> = {
  tall: { at: [0.62, -0.5], to: [1.1, -3.2] },
  wide: { at: [2.1, -0.5], to: [3.1, -2.6] },
};
/** How much of the board the model fills. */
const FILLS = 0.93;
/** So near one stands at the board, and so far beside what one holds the lens to. */
const REACH = -0.68;
const BESIDE = 0.4;
/** Seconds: one walks there and takes the lens, holds it there, and then sees what stayed from near. */
const LENS = { from: 1, has: 1.35, there: 2, near: 2.75 } as const;
/** And for the layers: when they have all gone up, and how long after each other they come down. */
const FALL = { up: 0.9, first: 1.2, each: 1, long: 0.5 } as const;
const AHEAD = 0.07;
/** The lens, in metres: how far its glass goes, and how long its handle is. */
const GLASS = 0.2;
const HANDLE = 0.27;
/** Where its handle goes: down, and to whoever holds it. */
const ALONG = new T.Vector3(0.52, -0.84, 0.14).normalize();
const BRASS: Look = { color: "#e3ae4d", shade: "#8a5b53", shine: 0.5 };
const GRIP: Look = { color: "#7c4630", shade: "#6d4a62", shine: 0.15 };
/** What the telescope and the bench show: where it is in the paintings. */
const CROPS = {
  condor: { tall: { x: 0.2, y: 0.15, of: 0.6 }, wide: { x: 0.44, y: 0.03, of: 0.36 } },
  cliffs: { tall: { x: 0, y: 0.32, of: 0.56 }, wide: { x: 0.07, y: 0.08, of: 0.36 } },
  bench: { x: 0.42, y: 0.585, of: 0.58 },
} satisfies { condor: Ways<Crop>; cliffs: Ways<Crop>; bench: Crop };
/** What the three rocks are mostly made of: lime, grains of quartz, and clay with quartz in it. */
const MADE = ["CaCO3", "SiO2", "Al2O3 + SiO2"] as const;
/** A formula that ends there, in the colours of its elements. */
function formula(c: CanvasRenderingContext2D, of: string, right: number, y: number) {
  c.lineJoin = "round";
  c.textBaseline = "middle";
  let x = right;
  for (const { text, colour, low } of pieces(of).reverse()) {
    c.font = `600 ${low ? 48 : 78}px "Rubik Variable", "Rubik", sans-serif`;
    x -= c.measureText(text).width + 2;
    c.lineWidth = 13;
    c.strokeStyle = "rgba(40,20,28,.82)";
    c.strokeText(text, x, y + (low ? 24 : 0));
    c.fillStyle = colour ?? "#fff8e6";
    c.fillText(text, x, y + (low ? 24 : 0));
  }
}
/** What was here before comes out of the middle, round and with a soft edge, and goes down into the ground. */
const wasFragment = `uniform sampler2D map;uniform float k,shape;varying vec2 v;void main(){float d=length(vec2((v.x-.5)*shape,v.y-.3));float a=(1.-smoothstep(k-.16,k,d))*smoothstep(0.,.07,v.y);if(a<.004)discard;vec3 c=texture2D(map,v).rgb;c+=.5*smoothstep(k-.3,k-.1,d)*step(d,k)*(1.-step(1.6,k));gl_FragColor=vec4(c,a);
 #include <colorspace_fragment>
}`;
const plainVertex =
  "varying vec2 v;void main(){v=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}";
const SHAPE = 16 / 9;
/** Where the yellow sea lily is in the picture of the sea: from its left, from above, and how wide, in parts of its height. */
const LILY = { x: 0.604, y: 0.61, size: 0.17 } as const;
/** Where that picture stands: behind the model, and before everything of today. */
const WAS: Ways<{ at: Spot; high: number }> = {
  tall: { at: [0, -0.3, -2.9], high: 6.4 },
  wide: { at: [0, -0.35, -2.9], high: 7 },
};

/**
 * A ranger in the Grand Canyon, in the United States. Beside her stands a model of its wall, and one finds out in which
 * layer something stayed, which of them was there first, and what was here at that time.
 */
export class Canyon extends Country<typeof files> {
  readonly behind = "#f2c892";
  readonly light: Lit = { sun: "#fff0d6", shade: "#a487b4", edge: "#ffe2ac", from: [-0.45, 0.8, 0.5] };
  readonly #board = new T.Group();
  readonly #layers: Sheet[] = [];
  readonly #lens = new T.Group();
  #glass: Sheet | null = null;
  #condor: Bird | null = null;
  #scope: Scope | null = null;
  #was: T.Mesh<T.PlaneGeometry, T.ShaderMaterial> | null = null;
  #sight: CanyonSight | null = null;
  /** How long one holds the lens, or looks at the layers, in seconds. */
  #gone = 0;
  #fell = 99;
  /** How far the board came from aside, and how far the past is there: from 0 to 1. */
  #came = 1;
  #past = 0;
  #shake = 0;
  #landed = 0;

  constructor(signal: AbortSignal, calm: boolean) {
    super(signal, calm, files, places);
  }
  protected readonly who = "ranger";
  /** She tells of the canyon, and shows where to look. */
  protected around() {
    const near = this.#sight?.near ?? null;
    const to =
      near === "condor" || near === "cliffs" ? "sky" : near || this.#sight?.lens ? "beside" : "child";
    return { works: to === "child", to } as const;
  }
  static files = () => Object.values(files);
  override stand(tall: boolean): Stand | null {
    const s = this.#sight;
    const now = tall ? "tall" : "wide";
    if (s?.goes) return LOOKS[now];
    if (!s?.lens) return null;
    const { x, z } = this.#spot(s.lens);
    return { at: [x + BESIDE, REACH], to: [x + 0.08, z] };
  }
  /** The sea lily that one may touch: the middle of its arms, and how wide they are. */
  lily(tall: boolean): { at: T.Vector3; size: number } {
    const { at, high } = WAS[tall ? "tall" : "wide"];
    const x = (LILY.x - 0.5) * high * SHAPE;
    return { at: new T.Vector3(at[0] + x, at[1] + high * (1 - LILY.y), at[2]), size: high * LILY.size };
  }
  show(sight: CanyonSight) {
    const was = this.#sight;
    this.#sight = sight;
    if (was?.lens !== sight.lens) this.#gone = 0;
    if (sight.falls && !was?.falls) this.#fell = this.#landed = 0;
    if (!sight.falls) this.#fell = 99;
    // Whoever finds this place again in the middle finds all as it was.
    if (!was) this.#came = sight.around || sight.was ? 0 : 1;
  }
  /** Where the lens is held: before the middle of a layer, and no higher than an arm reaches. */
  #spot(layer: Layer): T.Vector3 {
    const { at, wide } = BOARD[this.tall ? "tall" : "wide"];
    const i = bands.indexOf(layer);
    const y = Math.min(0.235, bandOf(i).y * FILLS);
    return new T.Vector3(-0.16 + i * 0.05, y, 0.05)
      .multiplyScalar(wide)
      .applyAxisAngle(new T.Vector3(1, 0, 0), LEANS)
      .add(new T.Vector3(...at));
  }

  protected furnish() {
    const sun = this.sun;
    this.#condor = this.own(
      new Bird("condor", { sun, air: AIR, size: ROUNDS.tall.size, order: -8.5, thick: 0.0075 }),
    );
    this.#scope = this.own(new Scope(sun, AIR));
    for (const b of [this.#condor, this.#scope.bird]) b.plumage = this.tex.plumage as T.Texture;
    this.group.add(this.#condor.group, this.#scope.group);
    this.#models();
    this.#lenses();
    this.#pasts();
  }
  #models() {
    const b = this.#board;
    b.rotation.x = LEANS;
    this.easel(b, HIGH * FILLS, this.tex.planks as T.Texture, 1.055);
    const map = this.tex.wall as T.Texture;
    bands.forEach((_, i) => {
      const [from, to] = partOf(i);
      const high = bandOf(i).high + (WALL.room * 2) / WALL.wide;
      // The upper ones lie over the edge of those below.
      const m = this.sheet(FILLS, high * FILLS, 2 + (bands.length - i) * 0.1);
      const uv = m.geometry.getAttribute("uv");
      for (let q = 0; q < uv.count; q++) uv.setY(q, 1 - to + uv.getY(q) * (to - from));
      m.material.map = map;
      this.#layers.push(m);
      b.add(m);
    });
    this.group.add(b);
  }
  #lenses() {
    const l = this.#lens;
    const add = (g: T.BufferGeometry, look: Look, at: Spot = [0, 0, 0]) =>
      this.solids.add(l, g, look, [at], 0.007);
    const turn = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), ALONG);
    const on = (far: number): Spot => ALONG.clone().multiplyScalar(far).toArray();
    add(new T.TorusGeometry(GLASS, 0.017, 12, 44), BRASS);
    add(new T.CylinderGeometry(0.017, 0.017, 0.06, 14).applyQuaternion(turn), BRASS, on(GLASS + 0.035));
    add(
      new T.CylinderGeometry(0.024, 0.02, HANDLE, 14).applyQuaternion(turn),
      GRIP,
      on(GLASS + 0.06 + HANDLE / 2),
    );
    const glass = this.own(new T.CircleGeometry(GLASS, 44));
    // A picture is wider than it is high, and the glass shows its middle.
    const uv = glass.getAttribute("uv");
    for (let i = 0; i < uv.count; i++) uv.setX(i, 0.5 + (uv.getX(i) - 0.5) * 0.61);
    this.#glass = new T.Mesh(
      glass as unknown as T.PlaneGeometry,
      this.own(new T.MeshBasicMaterial({ transparent: true, depthWrite: false })),
    );
    this.#glass.renderOrder = 4;
    l.add(this.#glass);
    this.group.add(l);
  }
  #pasts() {
    const mat = this.own(
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        uniforms: {
          map: { value: this.tex.sea ?? null },
          k: { value: 0 },
          shape: { value: SHAPE },
        },
        vertexShader: plainVertex,
        fragmentShader: wasFragment,
      }),
    );
    this.#was = new T.Mesh(this.own(new T.PlaneGeometry(SHAPE, 1)), mat);
    this.#was.renderOrder = -5.5;
    this.#was.visible = false;
    this.group.add(this.#was);
  }
  protected settle(tall: boolean) {
    const now = tall ? "tall" : "wide";
    this.#board.scale.setScalar(BOARD[now].wide);
    const { at, high } = WAS[now];
    this.#was?.position.set(at[0], at[1] + high / 2, at[2]);
    this.#was?.scale.set(high, high, 1);
  }

  /** It goes its wide rounds on the warm air over the canyon. */
  #glides(time: number) {
    const c = this.#condor;
    if (!c) return;
    c.group.position.set(...ROUNDS[this.tall ? "tall" : "wide"].at);
    const { at } = c.step(this.calm ? 3.2 : time);
    c.haze = 0.09 - (at[2] / c.ride.deep) * 0.09;
  }
  protected goes(dt: number, time: number) {
    this.#glides(time);
    this.#comes(dt);
    this.#falls(dt);
    this.#holds(dt);
    this.#before(dt);
    this.#nears(dt, time);
  }
  /** The model stands in the middle as long as one reads it, and otherwise behind her. */
  #comes(dt: number) {
    const s = this.#sight;
    const now = this.tall ? "tall" : "wide";
    const on = !s?.around && !s?.was;
    const k = this.calm ? 1 : dt / 1.5;
    this.#came = Math.min(1, Math.max(0, this.#came + (on ? k : -k)));
    const c = ease(this.#came);
    const b = this.#board;
    b.position.set(...ASIDE[now]).lerp(new T.Vector3(...BOARD[now].at), c);
    b.position.y += Math.sin(c * Math.PI) * 0.06;
    b.rotation.y = (1 - c) * 0.42;
    this.#shake = Math.max(0, this.#shake - dt * 4);
    b.rotation.z = this.calm ? 0 : Math.sin(this.#shake * 14) * this.#shake * 0.006;
  }
  /** All but the lowest go up, and then come down in the order in which they came to be. */
  #falls(dt: number) {
    const s = this.#sight;
    if (this.calm) this.#fell = 99;
    else this.#fell += dt;
    const t = this.#fell;
    this.#layers.forEach((m, i) => {
      const { y } = bandOf(i);
      const turn = bands.length - 2 - i;
      let [up, seen] = [0, 1];
      if (turn >= 0) {
        const begins = FALL.first + turn * FALL.each;
        const k = (t - begins) / FALL.long;
        if (t < begins) {
          up = ease(t / FALL.up) * 0.34;
          seen = 1 - ease((t / FALL.up - 0.35) / 0.65);
        } else if (k < 1) {
          up = 0.5 * (1 - k * k);
          seen = ease(k * 4);
        } else if (t < 90 && this.#landed <= turn) {
          this.#landed = turn + 1;
          this.#shake = 1;
        }
      }
      m.position.set(0, y * FILLS + up, 0.004 + i * 0.001 + (up ? 0.02 : 0));
      m.material.opacity = seen;
      const dark = s?.lit && bands[i] !== s.lit ? 0.56 : 1;
      const was = m.material.color.r;
      m.material.color.setScalar(was + (dark - was) * (1 - Math.exp(-dt * 6)));
    });
  }
  /** It lies on the ledge of the board, until one takes it and holds it before a layer. */
  #holds(dt: number) {
    const s = this.#sight;
    const l = this.#lens;
    const b = this.#board;
    b.updateMatrix();
    l.visible = this.#came > 0.97 && this.#fell > 90;
    const rest = new T.Vector3(0.3, ledgeOf(HIGH * FILLS) + 0.12, 0.075).applyMatrix4(b.matrix);
    const lies = new T.Quaternion().setFromEuler(new T.Euler(-0.55, 0, 1.15));
    l.position.copy(rest);
    l.quaternion.copy(lies);
    const glass = this.#glass?.material;
    if (glass) glass.opacity = 0.2;
    if (!s?.lens) return this.lets(dt);
    this.#gone += this.calm ? 9 : dt;
    // Whoever still walks there has nothing in their hands yet.
    if (!this.calm && this.#gone > LENS.from && !this.there) this.#gone = LENS.from;
    const t = this.#gone;
    const work = ease((t - LENS.has) / (LENS.there - LENS.has));
    const to = this.#spot(s.lens);
    to.z += AHEAD;
    l.position.lerp(to, work);
    l.position.z += Math.sin(work * Math.PI) * 0.1;
    l.quaternion.slerp(new T.Quaternion(), work);
    const shows = ease((t - LENS.there) / 0.35);
    const map = this.tex[stayed[s.lens]] as T.Texture;
    if (glass) {
      if (glass.map !== map) {
        glass.map = map;
        glass.needsUpdate = true;
      }
      glass.opacity = 0.2 + 0.8 * shows;
    }
    this.holds("Left", l, ease((t - LENS.from) / (LENS.has - LENS.from)), {
      at: ALONG.clone()
        .multiplyScalar(GLASS + 0.06 + HANDLE * 0.5)
        .toArray(),
      way: ALONG.clone().negate().toArray(),
      palm: [0.4, 0, 1],
      round: 0.022,
    });
  }
  /** What was here before rises behind the model. */
  #before(dt: number) {
    const m = this.#was;
    if (!m) return;
    const to = this.#sight?.was ? 1 : 0;
    const k = this.calm ? 1 : dt / (to ? 2.4 : 0.7);
    this.#past += Math.max(-k, Math.min(k, to - this.#past));
    if (this.#sight?.was) m.material.uniforms.map = { value: this.tex[this.#sight.was] };
    m.visible = this.#past > 0;
    m.material.uniforms.k = { value: ease(this.#past) * 1.75 };
  }
  #nears(dt: number, time: number) {
    const s = this.#sight;
    const near = s?.near ?? (s?.lens && this.#gone > LENS.near ? s.lens : null);
    const now = this.tall ? "tall" : "wide";
    const bird = near === "condor";
    this.glimpse(dt, bird ? null : near, () => this.#draws(near as Near));
    const scope = this.#scope;
    if (!scope) return;
    const seen = scope.step(dt, time, this.calm, bird, this.tex[now] as T.Texture, CROPS.condor[now]);
    this.nearly(scope.group, seen);
  }
  #draws(near: Near): HTMLCanvasElement {
    if (near.startsWith("bowl")) return bowl(Number(near.slice(-1)));
    const all = { x: 0, y: 0, of: 1 };
    const t = this.tex as Record<keyof typeof files, T.Texture>;
    if (near === "grains")
      return framed((c, wide, high) => {
        cropped(c, t.grains, all);
        MADE.forEach((of, i) => {
          formula(c, of, wide * 0.55, (high * (i + 0.5)) / MADE.length);
        });
      });
    if (near === "bench")
      return framed((c, wide, high) => {
        c.fillStyle = "#b9673f";
        c.fillRect(0, 0, wide, high);
        cropped(c, t.right, CROPS.bench);
      });
    if (near === "cliffs") {
      const now = this.tall ? "tall" : "wide";
      return framed((c, wide, high) => {
        cropped(c, t[now], CROPS.cliffs[now]);
        // The round edge of what one looks through.
        const g = c.createRadialGradient(wide / 2, high / 2, high * 0.56, wide / 2, high / 2, high * 0.82);
        g.addColorStop(0, "rgba(24,12,24,0)");
        g.addColorStop(0.35, "rgba(24,12,24,.72)");
        g.addColorStop(1, "rgba(24,12,24,.96)");
        c.fillStyle = g;
        c.fillRect(0, 0, wide, high);
      });
    }
    return framed((c) => void cropped(c, t[stayed[near as Layer]], all));
  }
}
