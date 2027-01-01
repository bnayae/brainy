import * as T from "three";
import { Pictures } from "../../street/place/place";
import type { Shot, Stage } from "../live";
import { Around } from "./around";
import { Mark } from "./choices";
import { Craft, INK, paintFace } from "./craft";
import type { End, Rift } from "./rift";

/** A piece that was cut out of the ground stands beside the way, in the cold part of the street. */
const GROUND = [8.7, -9.9, -Math.PI / 2] as const;
const files = { map: new URL("../../../assets/town/globe/map.avif", import.meta.url).href };
/** How wide, deep and high it is, and how high it stands. */
const [WIDE, DEEP, HIGH] = [5.5, 1.9, 1.15] as const;
const UP = 0.42;
/** How far before it the circles lie. */
const NEAR = 2.6;
/** The ground of the sea is so much lower than the land. */
const SEA = 0.62;
/** How far along, up and back each half is cut into. */
const [ALONG, LAYERS, ACROSS] = [56, 9, 12] as const;
/** The map that comes up behind it: so many degrees from side to side, and from here to there. */
const [SPAN, SOUTH, NORTH] = [250, -52, 72] as const;
const DEGREE = WIDE / SPAN;
const TALL = (NORTH - SOUTH) * DEGREE;
const FIRES = 40;

/** What the two plates do: they part, meet, go past each other, or one of them goes down under the other. */
export type Moves = "apart" | "together" | "aside" | "sinks";
export interface PlatesLook {
  /** With another name everything begins again. */
  asked: string;
  /** What happens there. Null: they lie still. */
  moves: Moves | null;
  /** The left one is the ground of a sea. */
  sea: boolean;
  /** What is seen far behind them, where this happens: a volcano, mountains with snow, or hills with a fault before them. */
  behind: End | "fault";
  /** Arrows show where each goes. */
  arrows: Moves | null;
  /** Words over it: from -1 to 1 from left to right, and so high over the ground of the street. */
  says: readonly { text: string; x: number; y: number }[];
  /** A map of the world with its fires, and places that are named on it. */
  map: {
    mid: number;
    fires: readonly (readonly [lon: number, lat: number])[];
    says: readonly { text: string; lon: number; lat: number }[];
  } | null;
}
const SAYS = 5;
const MOVES: readonly Moves[] = ["apart", "together", "aside", "sinks"];
const soft = (r: number, w: number) => Math.exp(-((r / w) ** 2));
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** The ground itself: each half is a front that is cut, a top, and the two faces at its ends. */
class Half {
  readonly mesh: T.Mesh;
  /** Of each corner: how far from the seam, which layer, and how far back. */
  readonly #rest: Float32Array;
  readonly #side: -1 | 1;

  constructor(craft: Craft, paint: T.Material, side: -1 | 1) {
    this.#side = side;
    const [rest, uv, face, index]: [number[], number[], number[], number[]] = [[], [], [], []];
    const grid = (a: number, b: number, kind: number, at: (i: number, k: number) => number[]) => {
      const from = rest.length / 3;
      for (let i = 0; i <= a; i++)
        for (let k = 0; k <= b; k++) {
          const [r = 0, v = 0, d = 0] = at(i / a, k / b);
          rest.push(r, v, d);
          uv.push(0.5 + side * r * 0.5, kind === 1 ? d : v);
          face.push(kind);
          if (i === a || k === b) continue;
          const n = from + i * (b + 1) + k;
          index.push(n, n + 1, n + b + 1, n + 1, n + b + 2, n + b + 1);
        }
    };
    // Closer together at the seam, where everything happens.
    const near = (q: number) => q ** 1.6;
    grid(ALONG, LAYERS, 0, (q, v) => [near(q), v, 0]);
    grid(ALONG, ACROSS, 1, (q, d) => [near(q), 1, d]);
    for (const r of [0, 1]) grid(LAYERS, 4, 2, (v, d) => [r, v, d]);
    this.#rest = new Float32Array(rest);
    const g = new T.BufferGeometry();
    g.setAttribute("position", new T.BufferAttribute(new Float32Array(rest.length), 3));
    g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    g.setAttribute("face", new T.Float32BufferAttribute(face, 1));
    g.setAttribute("rise", new T.BufferAttribute(new Float32Array(rest.length / 3), 1));
    g.setIndex(index);
    this.mesh = craft.mesh(g, paint);
    this.mesh.frustumCulled = false;
  }
  /** `much`: how far each move has gone, from 0 to 1. `sea`: how much of a sea's ground the left half is. */
  lay(much: Readonly<Record<Moves, number>>, sea: number) {
    const s = this.#side;
    const at = this.mesh.geometry.getAttribute("position") as T.BufferAttribute;
    const rise = this.mesh.geometry.getAttribute("rise") as T.BufferAttribute;
    const half = WIDE / 2;
    const low = s < 0 ? 1 - (1 - SEA) * sea : 1;
    for (let i = 0; i < rise.count; i++) {
      const [r = 0, v = 0, d = 0] = this.#rest.subarray(i * 3, i * 3 + 3);
      let x = s * r * half;
      let y = v * HIGH * low;
      let z = -d * DEEP;
      const rough = 0.5 + 0.5 * Math.sin(d * 9 + x * 4.1) * Math.sin(x * 11.3 + d * 3.7);
      // What lies still isn't quite flat either.
      y += v * (1 - (s < 0 ? sea : 0)) * 0.035 * Math.sin(x * 2.3 + d * 2) * Math.min(1, r * 4);
      if (much.apart) {
        const gap = GAP * much.apart;
        x = s * (gap + r * (half - gap));
        y -= much.apart * 0.42 * v * soft(r, 0.2);
      }
      if (much.together) {
        const k = much.together;
        x = s * r * half * (1 - 0.14 * k);
        const ridge = 1 - 0.55 * Math.abs(d - 0.42) * 2;
        const top = soft(r, 0.36) * (0.56 + 0.44 * soft(r, 0.17));
        y += k * v * 1.75 * top * ridge * (0.84 + 0.32 * rough * (1 - soft(r, 0.03)));
        y += k * v * 0.55 * soft(r, 0.5) * 0.4;
        // The layers lie in folds.
        y += k * (1 - v) * v * 0.9 * Math.sin(r * 26) * soft(r, 0.45);
      }
      if (much.aside) z += s * 0.58 * much.aside;
      if (much.sinks) {
        const k = much.sinks;
        // So high is the upper side of the one that goes down.
        const down = (q: number) => HIGH * SEA - Math.max(0, q + 0.35) * 0.72 * k;
        if (s < 0) {
          // More of it comes from outside, so its far end stays.
          x += k * 1.55 * (1 - r ** 1.4);
          y = v * HIGH * low + (down(x) - HIGH * SEA);
          // No lower than the table that it stands on, where it melts.
          y = Math.max(y, 0.02 * (1 + v));
        } else {
          const floor = clamp(down(x) + 0.02, 0, HIGH * 0.94);
          const fire = Math.hypot(x - FIRE, (d - 0.45) * DEEP * 0.9);
          const cone = Math.max(0, 1 - fire / 0.85) ** 1.25 * 1.15;
          const crater = Math.max(0, 1 - fire / 0.17) * 0.34;
          y = floor * k * (1 - v) + y * (1 - k * (1 - v) * 0) * (v > 0 ? 1 : 1 - k);
          y = Math.max(y, floor * k);
          y += v ** 2 * k * (cone - crater + 0.1 * soft(x - 0.5, 0.8));
        }
      }
      at.setXYZ(i, x, y, z);
      rise.setX(i, y - HIGH * low);
    }
    at.needsUpdate = rise.needsUpdate = true;
  }
}
/** How far each goes when they part, and where the mountain of fire stands. */
const GAP = 0.62;
const FIRE = 1.25;

/** A cut piece of the ground. Its plates part, meet, or go past each other, and one sees what comes of it. */
export class Plates {
  readonly craft: Craft;
  /** The valley that it was cut out of. What the plates do here happens there too. */
  readonly around: Around<Rift>;
  readonly #off = new AbortController();
  readonly #model = new T.Group();
  readonly #halves: readonly [Half, Half];
  readonly #u = { sea: { value: 0 }, hot: { value: 0 }, time: { value: 0 }, sinks: { value: 0 } };
  readonly #much: Record<Moves, number> = { apart: 0, together: 0, aside: 0, sinks: 0 };
  #seaNow = 0;
  readonly #fire: T.Mesh;
  readonly #sea: T.Mesh;
  readonly #arrows: readonly [T.Group, T.Group];
  readonly #smoke: T.InstancedMesh;
  readonly #says: Mark[];
  readonly #board = new T.Group();
  readonly #chart = { map: { value: null as T.Texture | null }, mid: { value: 180 } };
  readonly #fires: T.InstancedMesh;
  #up = 0;
  #look: PlatesLook | null = null;
  #there = 0;
  #time = 0;
  /** What was laid last, so that nothing is laid again while it lies still. */
  #laid = "";
  readonly #calm: boolean;

  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    this.around = new Around(stage, GROUND, () => import("./rift").then((m) => m.Rift));
    this.#model.position.set(0, UP, DEEP / 2);
    craft.group.add(this.#model);
    const paint = craft.own(stage.scene.painted(undefined));
    Object.assign(paint.uniforms, this.#u);
    paint.vertexShader = paint.vertexShader.replace(
      "void main(){",
      "attribute float face,rise;varying float vF,vR;void main(){vF=face;vR=rise;",
    );
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", `${EARTH}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(earth(vU),1.);");
    this.#halves = [new Half(craft, paint, -1), new Half(craft, paint, 1)];
    for (const h of this.#halves) this.#model.add(h.mesh);

    // What comes up where they part.
    const hot = craft.own(
      new T.ShaderMaterial({
        uniforms: this.#u,
        vertexShader:
          "varying vec2 vU;varying vec3 vL;void main(){vU=uv;vL=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: MAGMA,
      }),
    );
    this.#fire = craft.mesh(new T.BoxGeometry(1, 1, DEEP * 0.985, 1, 1, 1).translate(0, 0.5, 0), hot);
    this.#fire.position.z = -DEEP / 2;
    this.#model.add(this.#fire);
    this.#sea = craft.mesh(
      new T.BoxGeometry(1, 1, DEEP * 0.99).translate(0.5, 0.5, 0),
      craft.own(
        new T.MeshBasicMaterial({ color: "#3f93c4", transparent: true, opacity: 0.6, depthWrite: false }),
      ),
    );
    this.#sea.position.set(-WIDE / 2, HIGH * SEA, -DEEP / 2);
    this.#sea.renderOrder = 3;
    this.#model.add(this.#sea);

    this.#arrows = [this.#arrow(), this.#arrow()];
    this.#smoke = craft.many(new T.SphereGeometry(0.16, 8, 6), craft.plain("#e9e4e2", 0.55), 9);
    this.#model.add(this.#smoke);
    this.#smoke.visible = false;
    this.#stand();
    this.#fires = this.#chartOf(stage);

    this.#says = Array.from({ length: SAYS }, () => new Mark("", [0, 0, 0], 0.62));
    for (const { mesh } of this.#says) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 9;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    this.#lay(true);
    void this.#load();
  }
  #stand() {
    const { craft } = this;
    const wood = craft.painted(256, 64, (c, w, h) => paintFace(c, w, h, "#7a4f33", 5, 2));
    craft.add(craft.mesh(new T.BoxGeometry(WIDE + 0.5, 0.14, DEEP + 1.2), wood), 0, UP - 0.07, 0);
    for (const x of [-1, 1])
      for (const z of [-1, 1])
        craft.add(
          craft.mesh(new T.BoxGeometry(0.2, UP, 0.2), wood),
          x * (WIDE / 2 - 0.2),
          UP / 2 - 0.05,
          z * (DEEP / 2 + 0.3),
        );
    craft.solid(0, 0, WIDE + 0.4, DEEP + 1);
  }
  #arrow() {
    const { craft } = this;
    const shape = new T.Shape();
    for (const [i, [x, y]] of [
      [-0.5, -0.07],
      [0.14, -0.07],
      [0.14, -0.22],
      [0.52, 0],
      [0.14, 0.22],
      [0.14, 0.07],
      [-0.5, 0.07],
    ].entries() as IterableIterator<[number, [number, number]]>)
      shape[i ? "lineTo" : "moveTo"](x, y);
    const g = new T.Group();
    const flat = new T.ShapeGeometry(shape);
    const edge = craft.mesh(flat.clone().scale(1.14, 1.34, 1), craft.plain(INK, 0.55));
    const face = craft.mesh(flat, craft.plain("#fffaf0"));
    edge.renderOrder = 5;
    face.renderOrder = 6;
    face.position.z = 0.01;
    g.add(edge, face);
    g.visible = false;
    this.#model.add(g);
    return g;
  }
  /** A map that stands up behind the ground, with a fire at each mountain of fire. */
  #chartOf(stage: Stage) {
    const { craft } = this;
    const paint = craft.own(stage.scene.painted(undefined));
    Object.assign(paint.uniforms, this.#chart);
    paint.fragmentShader = paint.fragmentShader
      .replace("void main(){", `${CHART}void main(){`)
      .replace("vec4 t=texture2D(map,vU);", "vec4 t=vec4(chart(vU),1.);");
    const wood = craft.painted(64, 64, (c, w, h) => paintFace(c, w, h, "#7a4f33", 9, 2));
    const back = craft.mesh(new T.BoxGeometry(WIDE + 0.3, TALL + 0.3, 0.1), wood);
    back.position.set(0, TALL / 2, -0.07);
    const sheet = craft.mesh(new T.PlaneGeometry(WIDE, TALL), paint);
    sheet.position.set(0, TALL / 2, 0);
    this.#board.add(back, sheet);
    this.#board.position.set(0, 0, -DEEP * 0.5);
    this.#board.visible = false;
    this.#model.add(this.#board);
    const cone = new T.Shape([
      new T.Vector2(-0.085, -0.05),
      new T.Vector2(0.085, -0.05),
      new T.Vector2(0, 0.105),
    ]);
    const fires = craft.many(new T.ShapeGeometry(cone), craft.plain("#ff5a2c"), FIRES);
    this.#board.add(fires);
    return fires;
  }
  async #load() {
    const pictures = new Pictures(this.#off.signal);
    try {
      const map = await pictures.get(files.map, 2048, undefined, T.NoColorSpace);
      if (this.#off.signal.aborted) return map.dispose();
      map.wrapS = T.RepeatWrapping;
      map.anisotropy = 4;
      this.#chart.map.value = this.craft.own(map);
    } catch {
      // Without the map the ground still moves, and the map comes the next time.
    }
  }
  show(look: PlatesLook) {
    const again = this.#look?.asked !== look.asked;
    this.#look = look;
    if (again) {
      for (const m of MOVES) this.#much[m] = 0;
      this.#seaNow = look.sea ? 1 : 0;
      this.#laid = "";
    }
    const { map } = look;
    if (map) {
      this.#chart.mid.value = map.mid;
      const m = new T.Matrix4();
      map.fires.slice(0, FIRES).forEach(([lon, lat], i) => {
        const [x, y] = this.#onMap(lon, lat, map.mid);
        this.#fires.setMatrixAt(i, m.makeTranslation(x, y, 0.02));
      });
      this.#fires.count = Math.min(FIRES, map.fires.length);
      this.#fires.instanceMatrix.needsUpdate = true;
    }
    const says = map
      ? map.says.map(({ text, lon, lat }) => {
          const [x, y] = this.#onMap(lon, lat, map.mid);
          return { text, at: [x, UP + y * 1 + MAP_UP, DEEP / 2 - DEEP * 0.5 + 0.12] as const };
        })
      : look.says.map(({ text, x, y }) => ({
          text,
          at: [(x * WIDE) / 2, UP + y, DEEP / 2 + 0.1] as const,
        }));
    this.#says.forEach((m, i) => {
      const one = says[i];
      m.write(one?.text ?? "");
      if (one) m.move(this.craft.out([...one.at]));
    });
  }
  #onMap(lon: number, lat: number, mid: number): [x: number, y: number] {
    const far = ((((lon - mid + 180) % 360) + 360) % 360) - 180;
    return [far * DEGREE, (lat - SOUTH) * DEGREE];
  }
  /** `now`: whether or not anything has changed. */
  #lay(now = false) {
    const key = [...MOVES.map((m) => this.#much[m].toFixed(4)), this.#seaNow.toFixed(3)].join();
    if (key === this.#laid && !now) return;
    this.#laid = key;
    for (const h of this.#halves) h.lay(this.#much, this.#seaNow);
    const { apart, sinks } = this.#much;
    this.#fire.visible = apart > 0.01;
    this.#fire.scale.set(Math.max(0.001, GAP * 2 * apart + 0.04), HIGH * (0.3 + 0.32 * apart), 1);
    this.#sea.visible = this.#seaNow > 0.02;
    // The sea reaches to where the land begins.
    this.#sea.scale.set(WIDE / 2 - 0.01, HIGH * (1 - SEA) * 0.8 * this.#seaNow, 1);
    this.#u.sea.value = this.#seaNow;
    this.#u.sinks.value = sinks;
  }
  /** `me`: where the player is, at it or not. */
  step(dt: number, cam: T.Camera, on: boolean, me?: readonly [x: number, z: number]) {
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    this.#time += dt;
    this.#u.time.value = this.#calm ? 0 : this.#time;
    let busy = 0;
    for (const m of MOVES) {
      const to = look.moves === m ? 1 : 0;
      const from = this.#much[m];
      // It goes as the ground does, slowly and with all its weight, and back a little faster.
      const k = this.#calm ? 1 : Math.min(1, dt / (to ? 2.2 : 0.9) / Math.max(0.02, Math.abs(to - from)));
      this.#much[m] = Math.abs(to - from) < 0.001 ? to : from + (to - from) * k;
      if (to && from < 1) busy = 1;
    }
    const place = this.around.now;
    if (place) {
      const { behind } = look;
      place.end = behind === "fault" ? "hills" : behind;
      // The mountains rise as the plates meet. Where nobody moves them they are there, as they are today.
      place.rise = this.#much.together;
      place.fault = Math.max(behind === "fault" ? 1 : 0, this.#much.aside);
      place.slip = this.#much.aside;
      place.open = this.#much.apart;
      place.heat = Math.max(this.#much.apart * 0.7, this.#much.sinks * 1.5);
    }
    this.around.step(dt, on, cam as T.PerspectiveCamera, me);
    this.#seaNow += ((look.sea ? 1 : 0) - this.#seaNow) * (this.#calm ? 1 : 1 - Math.exp(-dt * 6));
    if (Math.abs(this.#seaNow - (look.sea ? 1 : 0)) < 0.002) this.#seaNow = look.sea ? 1 : 0;
    this.#lay();
    // While it moves it trembles.
    const shake = busy && !this.#calm ? 0.014 : 0;
    this.#model.position.x = shake * Math.sin(this.#time * 61);
    this.#model.position.y = UP + shake * Math.abs(Math.sin(this.#time * 47));

    this.#arrows.forEach((a, i) => {
      const side = i ? 1 : -1;
      const { arrows } = look;
      a.visible = !!arrows && !look.map;
      if (!arrows) return;
      const sway = this.#calm ? 0 : 0.09 * Math.sin(this.#time * 3.2);
      const aside = arrows === "aside";
      const to = arrows === "apart" ? side : arrows === "sinks" ? 1 : -side;
      a.visible = a.visible && !(arrows === "sinks" && i === 1);
      a.rotation.set(
        aside ? -Math.PI / 2 : 0,
        0,
        aside ? (side > 0 ? -Math.PI / 2 : Math.PI / 2) : to > 0 ? 0 : Math.PI,
      );
      if (aside)
        a.position.set(side * WIDE * 0.3, HIGH + 0.1, -DEEP / 2 + side * (0.58 * this.#much.aside + sway));
      else a.position.set(side * WIDE * 0.33 + to * sway, HIGH * (arrows === "sinks" ? 0.34 : 0.5), 0.06);
    });
    const puffs = this.#much.sinks;
    this.#smoke.visible = puffs > 0.75;
    if (this.#smoke.visible) {
      const m = new T.Matrix4();
      for (let i = 0; i < 9; i++) {
        const k = this.#calm ? (i + 1) / 9 : (this.#time * 0.16 + i / 9) % 1;
        const size = (0.35 + k * 1.5) * Math.min(1, (1 - k) * 3) * (puffs - 0.75) * 4;
        m.makeScale(size, size, size).setPosition(
          FIRE + 0.1 * Math.sin(i * 2.4) + k * 0.45,
          HIGH + 0.9 + k * 1.5,
          -DEEP * 0.45,
        );
        this.#smoke.setMatrixAt(i, m);
      }
      this.#smoke.count = 9;
      this.#smoke.instanceMatrix.needsUpdate = true;
    }
    this.#up += ((look.map ? 1 : 0) - this.#up) * (this.#calm ? 1 : 1 - Math.exp(-dt * 4));
    this.#board.visible = this.#up > 0.02 && !!this.#chart.map.value;
    this.#board.position.y = MAP_UP - (1 - this.#up) * TALL;
    for (const h of this.#halves) h.mesh.visible = this.#up < 0.6;
    this.#there += ((on ? 1 : 0) - this.#there) * (this.#calm ? 1 : 1 - Math.exp(-dt * (on ? 2.5 : 7)));
    const many = look.map ? look.map.says.length : look.says.length;
    this.#says.forEach((m, i) => void m.step(i < many ? this.#there : 0, cam as T.PerspectiveCamera));
  }
  spot(x: number): [x: number, z: number] {
    return this.craft.spot(x, NEAR);
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 4.7, 15], [0, 2.4, 0], 60)
      : this.craft.shot([0, 3.5, 11.6], [0, 1.62, 0], 43);
  }
  dispose() {
    this.#off.abort();
    this.around.dispose();
    for (const m of this.#says) m.dispose();
    this.craft.dispose();
  }
}
const MAP_UP = 0.12;
/** The circle that calls one in. */
export const PLATES = { ground: GROUND, line: NEAR } as const;

const NOISE = `float rnd(vec2 p){return fract(sin(dot(floor(p),vec2(12.9,78.2)))*43758.5);}
float soft(vec2 p){vec2 f=fract(p);f=f*f*(3.-2.*f);return mix(mix(rnd(p),rnd(p+vec2(1,0)),f.x),mix(rnd(p+vec2(0,1)),rnd(p+1.),f.x),f.y);}`;
/** The layers of the ground where it is cut, and what grows and lies on it. */
const EARTH = `varying float vF,vR;uniform float sea,sinks,time;${NOISE}
vec3 layers(vec2 u,float under){
float w=u.y*6.+.24*sin(u.x*19.)+.12*sin(u.x*47.+1.),n=floor(w),f=fract(w);
vec3 c=n<1.?vec3(.9,.35,.13):n<2.?vec3(.5,.24,.15):n<3.?vec3(.78,.47,.22):n<4.?vec3(.55,.3,.18):n<5.?vec3(.87,.63,.35):vec3(.62,.37,.2);
if(under>.5)c=mix(c*vec3(.62,.66,.8),vec3(.27,.33,.42),.45);
c*=.86+.28*soft(u*vec2(70.,24.));
c=mix(c,c*.55,step(.955,soft(u*vec2(120.,44.))));
float e=min(f,1.-f)/max(fwidth(w),1e-4);
c=mix(vec3(.2,.11,.14),c,smoothstep(.7,1.7,e));
return mix(vec3(1.,.5,.14),c,smoothstep(.0,.16,u.y));}
vec3 earth(vec2 u){
bool under=u.x<.5&&sea>.5;
if(vF<.5||vF>1.5){vec3 c=layers(u,under?1.:0.);
if(!under&&u.y>.955&&vF<.5&&vR<.5)c=mix(c,vec3(.33,.55,.2),.85);
if(!under&&sinks>.3&&vF<.5){float x=(u.x-.5)*${WIDE.toFixed(1)}-${FIRE.toFixed(2)};
float pipe=abs(x+.08*sin(u.y*13.))-.07-.05*(1.-u.y);c=mix(c,vec3(1.,.5+.25*sin(time*3.+u.y*20.),.12),(1.-smoothstep(0.,.03,pipe))*smoothstep(.3,.9,sinks));}
return c;}
float n=soft(u*vec2(60.,24.))*.6+soft(u*vec2(150.,60.))*.4;
if(under)return mix(vec3(.55,.5,.36),vec3(.4,.4,.35),n);
vec3 c=mix(vec3(.3,.5,.18),vec3(.5,.68,.27),n);
float road=abs(u.y-.3+.03*sin(u.x*30.));
c=mix(c,vec3(.8,.72,.58)*(.85+.25*n),1.-smoothstep(.075,.09,road));
c=mix(c,vec3(.25,.16,.16),(1.-smoothstep(.006,.014,abs(road-.086)))*.8);
float h=vR+(n-.5)*.3;
c=mix(c,vec3(.45,.4,.42)*(.75+.5*n),smoothstep(.34,.55,h));
c=mix(c,vec3(.96,.97,1.),smoothstep(1.02,1.16,h)*(1.-step(.3,sinks)));
if(sinks>.3){float d=length(vec2((u.x-.5)*${WIDE.toFixed(1)}-${FIRE.toFixed(2)},(u.y-.45)*${(DEEP * 0.9).toFixed(2)}));
c=mix(c,vec3(.34,.27,.29)*(.75+.5*n),1.-smoothstep(.5,.85,d+n*.2));
c=mix(c,vec3(1.,.55,.14),(1.-smoothstep(.1,.17,d))*smoothstep(.6,1.,sinks));
float run=abs(atan(u.y-.45,(u.x-.5)*2.)+1.45+.3*sin(d*9.));c=mix(c,vec3(1.,.42,.1),(1.-smoothstep(.1,.2,run))*(1.-smoothstep(.45,.7,d))*smoothstep(.8,1.,sinks));}
return c;}`;
/** It is hot and slow. */
const MAGMA = `varying vec2 vU;varying vec3 vL;uniform float time;${NOISE}
void main(){vec2 p=vec2(vL.x*5.5+vL.z*2.,vL.y*3.2+vL.z*4.-time*.2);p+=.35*vec2(sin(p.y*2.1),sin(p.x*1.7));
float n=soft(p*1.6)*.6+soft(p*4.)*.4;
vec3 c=mix(vec3(.86,.2,.05),vec3(1.,.72,.2),smoothstep(.25,.75,n));
c=mix(c,vec3(.3,.1,.08),smoothstep(.66,.8,soft(p*2.3+7.))*.75);
c=mix(c,vec3(.26,.15,.16),smoothstep(.3,.5,abs(vL.x))*.6);
gl_FragColor=vec4(c,1.);}`;
const CHART = `uniform float mid;
float bar(float a,float w){float d=abs(a),f=fwidth(a)*.7;return 1.-smoothstep(w-f,w+f,d);}
vec3 chart(vec2 u){float lon=mid+(u.x-.5)*${SPAN}.,lat=${SOUTH}.+u.y*${NORTH - SOUTH}.;
vec3 c=texture2D(map,vec2(lon/360.+.5,lat/180.+.5)).rgb;
c=mix(c,vec3(1.,.66,.2),bar(lat,.4)*.6);
vec2 e=min(u,1.-u)*vec2(${WIDE.toFixed(1)},${TALL.toFixed(2)});
return mix(vec3(.2,.13,.18),c,smoothstep(.02,.035,min(e.x,e.y)));}`;
