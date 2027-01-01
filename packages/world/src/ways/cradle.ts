import * as T from "three";
import { Hands, type Hold, newHold } from "../characters/hands";
import type { Bend } from "../characters/motion";
import type { Doer, Doing } from "../characters/strike";
import { lettering } from "../street/marks";
import { Far } from "./far";
import { block, chance, colour, contact, type Kit, type Look, type Moves, soft } from "./kit";
import type { Show, Step, Way, WayKind } from "./way";

/**
 * To the street of physics: six balls of bronze that hang in a row, before an arch of stone. One pulls the last of them
 * aside and lets go, and the one at the other end jumps. Nobody touched it: the push went through all the others.
 */
const WORD = "פיזיקה";
/** From right to left, as it is read: the first letter is the one that jumps. */
const X = Array.from(WORD, (_, i) => 0.85 - i * 0.34);
const LAST = WORD.length - 1;
const BALL = 0.168;
const [BAR, LONG, ROW] = [3.2, 1.56, 0.75];
/** How far one pulls it, and how long one swing to one side and back takes, in seconds. */
const PULL = 0.42;
const SWING = 0.8;
/** How long the hand takes to get there, until one lets go, and until the street is seen in the arch, in seconds. */
const [REACHES, LETS, OPENS] = [0.5, 1.5, 2.1];
/** The arch: its middle, and from there to its inner and to its outer edge. */
const [HIGH, R, OUT] = [1.5, 0.93, 1.36];
/** All the balls, their threads, and what stays where it is. */
const PARTS = WORD.length * 2 + 1;

class Cradle implements Way {
  readonly group = new T.Group();
  readonly #near = { value: 0 };
  readonly #load = { value: 0 };
  readonly #parts: T.IUniform<T.Matrix4[]> = {
    value: Array.from({ length: PARTS }, () => new T.Matrix4()),
  };
  readonly #way;
  readonly #spill;
  readonly #dust;
  /** Since somebody began to pull it, in seconds. */
  #since = 0;
  /** How much the hand is on it, and where that is. */
  #holds = 0;
  readonly #hand = new T.Vector3();

  constructor(kit: Kit, far: Far) {
    const moves: Moves = {
      head: "attribute float part;",
      code: "int i=int(part+.5);p=(parts[i]*vec4(p,1.)).xyz;n=mat3(parts[i])*n;",
      uniforms: { parts: this.#parts },
    };
    const still = { part: [PARTS - 1] };
    const stone: Look = {
      map: kit.picture("slab"),
      size: [1.5, 0.25],
      tint: "#cbb9c4",
    };
    const dark: Look = { tint: "#5a3a2c", metal: 0.8, shine: 0.3 };
    const all = kit.solid(moves);
    // The arch: each of its stones a little different, as if somebody had laid them by hand.
    const wide = OUT - R;
    for (const s of [-1, 1])
      for (let i = 0; i < 4; i++) {
        const w = wide * (1 + 0.1 * (chance(i, s + 3) - 0.5));
        all.add(block(w, HIGH / 4 - 0.012, 0.5, 0.035), stone, [s * (R + wide / 2), (i + 0.5) * (HIGH / 4), 0, 0, 0.05 * (chance(i, s + 5) - 0.5)], 0.01, still); // biome-ignore format: in a line
      }
    for (let i = 0; i < 9; i++) {
      const a = ((i + 0.5) / 9) * Math.PI;
      const r = (R + OUT) / 2;
      all.add(block(wide * (i === 4 ? 1.16 : 1), 0.385, 0.5, 0.035), stone, [Math.cos(a) * r, HIGH + Math.sin(a) * r, 0, 0, 0, a], 0.01, still); // biome-ignore format: in a line
    }
    // The frame that they hang on.
    for (const z of [-0.45, 0.45]) {
      const rail = new T.CylinderGeometry(0.035, 0.035, 4.3, 8).rotateZ(Math.PI / 2);
      all.add(rail, dark, [0, BAR, ROW + z], 0.008, still);
      for (const x of [-2.15, 2.15])
        all
          .add(new T.CylinderGeometry(0.035, 0.04, BAR, 8), dark, [x, BAR / 2, ROW + z], 0.008, still)
          .add(new T.CylinderGeometry(0.06, 0.12, 0.09, 10), dark, [x, 0.045, ROW + z], 0.008, still);
    }
    const thread: Look = { tint: "#e9dcc0" };
    for (const i of X.keys()) {
      all.add(new T.SphereGeometry(BALL, 18, 12), { tint: "#b0692c", metal: 0.9, shine: 0.6 }, [], 0.008, { part: [i] }); // biome-ignore format: in a line
      for (const z of [-0.45, 0.45]) {
        // One metre high. Its part makes it as long as it is now.
        const line = new T.CylinderGeometry(0.007, 0.007, 1, 4, 1, true).translate(0, 0.5, 0);
        const p = line.getAttribute("position");
        for (let k = 0; k < p.count; k++) p.setZ(k, p.getZ(k) + p.getY(k) * z);
        all.add(line, thread, [], 0, { part: [WORD.length + i] });
      }
    }
    this.#way = kit.pane(
      opening(R - 0.01),
      `${Far.glsl}void main(){vec2 q=vec2(vO.x,max(0.,vO.y-${HIGH.toFixed(2)}));float r=length(vec2(vO.x,(vO.y-1.25)*.72))/1.05,k=clamp((load-.34)/.66,0.,1.),f=fbm(vO.xy*2.2+vec2(time*.2,-time*.3)),edge=k*1.5,show=smoothstep(edge,edge-.28,r+.4*(f-.5));vec3 c=mix(glow*(.85+.4*f),see(vec2(0.)),smoothstep(0.,.85,show));float rim=smoothstep(.80,1.,max(length(q)/${R.toFixed(2)},abs(vO.x)/${R.toFixed(2)}));gl_FragColor=vec4(c+glow*rim*.35*(1.-.6*k),show);}`,
      { ...far.uniforms, load: this.#load, glow: { value: colour("#ffe2a0") } },
      { transparent: true, depthWrite: false },
    );
    this.#way.renderOrder = 3;
    this.#spill = kit.spill(0.8, 3.4, "#ffe0a0");
    this.#spill.mesh.position.z = 0.4;
    this.#dust = kit.sparks(
      48,
      (i, t) => {
        const q = (t * (0.1 + 0.1 * chance(i, 2)) + chance(i)) % 1;
        const much = this.#load.value * Math.sin(q * Math.PI) * 0.8;
        return [(chance(i, 3) - 0.5) * 2.4, 0.2 + q * 2.4, 0.1 + chance(i, 4) * 1.1, much];
      },
      "#fff0c8",
      0.035,
    );
    this.group.add(
      all.build(),
      this.#letters(kit),
      this.#way,
      contact(3.1, 1.6),
      this.#spill.mesh,
      this.#dust.mesh,
    );
  }
  /** Each letter lies on the front of its ball, and swings along. */
  #letters(kit: Kit) {
    const c = document.createElement("canvas");
    [c.width, c.height] = [128 * WORD.length, 128];
    const x = c.getContext("2d") as CanvasRenderingContext2D;
    Array.from(WORD, (l, i) =>
      lettering(x, l, [128 * i + 64, 64, 120, 120], 92, {
        back: "#3a1c0a",
        text: "#fff6e2",
        font: "Rubik, sans-serif",
      }),
    );
    const map = new T.CanvasTexture(c);
    map.colorSpace = T.NoColorSpace;
    map.anisotropy = 4;
    const faces = X.map((_, i) => {
      // The front of the ball, a little over it.
      const g = new T.SphereGeometry(BALL + 0.006, 8, 8, Math.PI / 2 - 0.85, 1.7, Math.PI / 2 - 0.85, 1.7);
      const { count } = g.getAttribute("position");
      g.setAttribute("part", new T.BufferAttribute(new Float32Array(count).fill(i), 1));
      return g;
    });
    const it = new T.BufferGeometry();
    const at: number[] = [];
    const uv: number[] = [];
    const part: number[] = [];
    const index: number[] = [];
    faces.forEach((g, i) => {
      const n = part.length;
      at.push(...g.getAttribute("position").array);
      const u = g.getAttribute("uv");
      for (let k = 0; k < u.count; k++) {
        uv.push((u.getX(k) + i) / WORD.length, u.getY(k));
        part.push(i);
      }
      index.push(...Array.from(g.index?.array ?? [], (k) => k + n));
    });
    it.setAttribute("position", new T.Float32BufferAttribute(at, 3));
    it.setAttribute("uv", new T.Float32BufferAttribute(uv, 2));
    it.setAttribute("part", new T.Float32BufferAttribute(part, 1));
    it.setIndex(index);
    const mesh = kit.pane(
      it,
      "void main(){vec4 c=texture2D(map,vU);if(c.a<.02)discard;gl_FragColor=vec4(c.rgb*(.92+.14*near),c.a);}",
      { map: { value: map }, near: this.#near, parts: this.#parts },
      {
        transparent: true,
        depthWrite: false,
        side: T.FrontSide,
        vertexShader: `attribute float part;uniform mat4 parts[${PARTS}];varying vec3 vP,vO,vN;varying vec2 vU;void main(){vO=position;vU=uv;vN=vec3(0.,0.,1.);vec4 w=modelMatrix*parts[int(part+.5)]*vec4(position,1.);vP=w.xyz;gl_Position=projectionMatrix*viewMatrix*w;}`,
      },
    );
    mesh.frustumCulled = false;
    mesh.renderOrder = 2;
    return mesh;
  }
  step({ t, dt, near, load, open, acts, hurry, who, calm, pixels }: Show) {
    this.#near.value = near;
    // One pulls it once one stands there. Whoever only walks through needs no hand for it.
    const [x0, z0] = kind.stand;
    const there = acts && Math.hypot(who.x - x0, who.z - z0) < 0.3;
    if (!near) this.#since = 0;
    else if (this.#since || there || hurry || load > 0.8) this.#since += hurry ? dt * 3 : dt;
    const since = this.#since;
    const free = Math.max(0, since - LETS);
    this.#load.value = Math.min(load, 0.34 + 0.66 * soft(0.3, OPENS, free)) * (free ? 1 : 0);
    // One end, then the other. In between they are still, and that is the wonder of it.
    const now = Math.cos((free / SWING) * Math.PI);
    const breath = calm || since ? 0 : 0.05 * Math.max(0, Math.sin(t * 1.9));
    const last = free
      ? calm
        ? 0
        : PULL * Math.max(0, now)
      : since
        ? PULL * soft(REACHES, LETS - 0.1, since)
        : breath;
    const first = free ? PULL * (calm ? 1 : Math.max(0, -now)) : 0;
    // They go up out of the way for whoever goes through.
    const long = LONG - 0.95 * soft(0, 1, open);
    for (const [i, x] of X.entries()) {
      const a = i === LAST ? -last : i === 0 ? first : 0;
      const ball = this.#parts.value[i] as T.Matrix4;
      ball.makeRotationZ(a).setPosition(x + Math.sin(a) * long, BAR - Math.cos(a) * long, ROW);
      this.#parts.value[WORD.length + i]?.copy(ball).multiply(high.makeScale(1, long, 1));
      if (i === LAST) this.#hand.setFromMatrixPosition(ball).add(side.set(-0.05, -0.03, BALL * 0.8));
    }
    this.group.localToWorld(this.#hand);
    const wants = acts && !calm && since > 0 && !free ? 1 : 0;
    this.#holds += (wants - this.#holds) * (1 - Math.exp(-dt * 9));
    this.#way.visible = this.#load.value > 0.32;
    this.#spill.power = 0.05 * near + 0.5 * soft(0.3, 1, this.#load.value);
    this.#dust.step(t, pixels, !calm && free > 0);
  }
  /** It doesn't open before the other one jumped. */
  ready() {
    return this.#since > LETS + OPENS;
  }
  act(o: Doer): Doing {
    return new Pull(o, this.#hand, () => this.#holds);
  }
}
const high = new T.Matrix4();
const side = new T.Vector3();

/** A hand on the last of them, for as long as it is pulled. */
class Pull implements Doing {
  readonly look: [number, number] = [0, 0];
  readonly ease = 1;
  readonly #o: Doer;
  readonly #at: T.Vector3;
  readonly #much: () => number;
  readonly #hands: Hands;
  readonly #hold: Hold = newHold();

  constructor(o: Doer, at: T.Vector3, much: () => number) {
    this.#o = o;
    this.#at = at;
    this.#much = much;
    this.#hands = new Hands(o.body, o.tall);
    o.motion.over = this;
  }
  pose(bend: Bend) {
    const k = this.#much();
    bend("Spine", 4, 0, 0, k);
    this.look[1] = -14 * k;
  }
  hold() {
    const k = this.#much();
    if (k < 0.01) return;
    const h = this.#hold;
    const q = this.#o.body.group.quaternion;
    h.at.copy(this.#at);
    h.along.set(0, 0.55, 0.85).normalize().applyQuaternion(q);
    h.palm.set(0, -0.3, 1).normalize().applyQuaternion(q);
    h.elbow.set(-0.5, -0.8, 0).normalize();
    this.#hands.hold("Right", h, k);
  }
  dispose() {
    if (this.#o.motion.over === this) this.#o.motion.over = null;
  }
}

/** What is open in the arch: straight sides and a round top. */
function opening(r: number) {
  const s = new T.Shape().moveTo(-r, 0).lineTo(r, 0).lineTo(r, HIGH).absarc(0, HIGH, r, 0, Math.PI, false);
  return new T.ShapeGeometry(s, 20);
}

export const kind: WayKind = {
  pictures: ["slab"],
  light: "#ffdf9c",
  hole: [1.35, 1.15],
  stand: [-1.7, 1.3],
  tall: { from: [-0.26, 2.1, 7.9], to: [-0.26, 1.6, 0], fov: 61 },
  wide: { from: [-0.5, 1.95, 5.8], to: [0, 1.55, 0], fov: 44 },
  beyond: 3.4,
  least: 3.4,
  stops: [
    [-1.15, 0, 0.24, 0.27, 2.9],
    [1.15, 0, 0.24, 0.27, 2.9],
    [-2.15, ROW, 0.07, 0.5, 3.2],
    [2.15, ROW, 0.07, 0.5, 3.2],
  ],
  step(k, [x, z]): Step {
    return { x: x * (1 - soft(0, 0.38, k)), y: 0, z: z + (-3.4 - z) * k };
  },
  build: (kit, far) => new Cradle(kit, far),
};
