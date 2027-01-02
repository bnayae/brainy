import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import type { Doer, Doing } from "../characters/strike";
import type { Box, Pictures } from "../street/place/place";
import { type Crossing, farFrom, LEAVES, REACH } from "../town/crossings";
import type { PlaceScene } from "../town/scene";
import { Far, Iris } from "./far";
import { kinds } from "./kinds";
import { CONTACT, clamp, colour, contact, Kit, letGo, soft } from "./kit";
import { arrivals, sheet } from "./pictures";
import { spots } from "./spots";
import {
  type Bring,
  COMES,
  type Door,
  type Shot,
  type Show,
  type Step,
  type Tool,
  type Way,
  type WayKind,
} from "./way";

/** From how near a way through wakes, in metres, and from where on it is fully awake. */
const [WAKES, AWAKE] = [5.4, 3.6];
/** How much one of several is awake that the button means from far away, so that one sees which one it is. */
const MEANT = 0.7;
/** How long a hand is off the stick until the player acts by itself, in seconds. */
const IDLE = 0.35;
/** No way through reaches further than this from the middle of its opening, with its lights. */
const TALLEST = 4.4;
/** From how far away on the wet ground doesn't show it any more, in metres. */
const SHOWN = 16;
/** How far before its opening its light stands, in metres. */
const SHINES = 0.6;
/** Who walks against it for so long is in a hurry, in seconds. */
const HURRY = 0.8;
/** And whoever walks off from an open one still faces it for a moment, until they have turned round. */
const TURNS = 0.25;
/** How long the camera takes to look at it, and how long one goes through, in seconds. */
const LOOKS = 1.1;
const THROUGH = 2.1;
/** When the new street begins to open over the picture, and when nothing else is left, as parts of that. */
const [OPENS, OPEN] = [0.3, 0.92];
const OPENING = 0.9;

export interface Ready {
  to: string;
  x: number;
  z: number;
  turn: number;
  kind: WayKind;
  sleeps: boolean;
  /** It wakes only once it is unlocked (`Ways.door`). */
  locked?: boolean;
  /** It is closed until the game of the place opens it (`unlock`). */
  waits?: boolean;
}
/**
 * The ways through that stand in a place. The place needs to know before it is built. Whose street isn't ready yet is only
 * a thing in the street, and never wakes.
 */
export const readyWays = (place: string, shut: readonly string[] = []): Ready[] =>
  Object.entries(spots[place] ?? {})
    .filter(([to, spot]) => !spot.secret || !shut.includes(to))
    .map(([to, spot]) => ({
      ...spot,
      to,
      sleeps: !!spot.sleeps || shut.includes(to),
      kind: kinds[spot.kind],
    }));
/** What they change in the place (town/data.ts): where its gates are, what stops one there, and where the signs hang. */
export const movedBy = (ways: readonly Ready[]) =>
  ways.map(({ kind, ...w }) => ({ ...w, boxes: kind.stops, sign: kind.sign, clears: kind.clears }));
/** The holes that they need in what is painted: each from the world to the way, and how far it goes there. */
export const gapsOf = (ways: readonly Ready[]) =>
  ways.flatMap(({ kind, ...w }) =>
    kind.gap ? [{ x: w.x, z: w.z, turn: w.turn, gap: kind.gap, fills: !!kind.fills }] : [],
  );
/** Where each of them is, and from where it is open: on every side of it. */
export function crossingOf({ to, x, z, turn, kind }: Ready): Crossing {
  const { round, stops, size, calls, opens: reach } = kind;
  if (round) return { to, x, z, turn, wide: round, deep: round, light: "around", reach, calls };
  if (size) return { to, x, z, turn, wide: size[0], deep: size[1], light: "along", reach, calls };
  const side = (k: 0 | 1, way: 1 | -1) =>
    way * Math.max(0, ...stops.map((s) => way * s[k] + (s[k ? 3 : 2] as number)));
  const [x0, x1, z0, z1] = [side(0, -1), side(0, 1), side(1, -1), side(1, 1)];
  const [a, b, c, s] = [(x0 + x1) / 2, (z0 + z1) / 2, Math.cos(turn), Math.sin(turn)];
  return {
    to,
    x: x + a * c + b * s,
    z: z - a * s + b * c,
    turn,
    wide: (x1 - x0) / 2,
    deep: (z1 - z0) / 2,
    light: "along",
    reach,
    calls,
  };
}
export const picturesOf = (ways: readonly Ready[]) => [...new Set(ways.flatMap((w) => w.kind.pictures))];
/** Brings what they are painted with: one file, or none where none of them stands. */
export async function painted(ways: readonly Ready[], pictures: Pictures, count: (n: number) => void) {
  const names = picturesOf(ways);
  const all = await pictures.cut(
    sheet.url,
    names.map((name) => sheet.boxes[name] as Box),
    count,
  );
  return Object.fromEntries(names.map((name, i) => [name, all[i] as T.Texture]));
}
/** What is seen through the way to a street. */
export const viewOf = (to: string) => arrivals[to]?.url;

interface Standing {
  o: Ready;
  crossing: Crossing;
  way: Way;
  far: Far;
  iris: Iris;
  /** From it to the world. */
  place: T.Matrix4;
  mid: T.Vector3;
  mouth: T.Vector3;
  colour: T.Color;
  s: Show;
  doing: ((o: Doer) => Doing) | null;
  locked: boolean;
  /** Somebody is at it, on whatever side. */
  beside: boolean;
}
interface Going {
  s: Standing;
  /** From 0 to 1, and where it began, seen from the way. */
  k: number;
  x: number;
  z: number;
}
/** What the place tells about the player, picture by picture. */
export interface Walker {
  x: number;
  z: number;
  /** Which way it looks, and how much the stick is pushed. */
  turn: number;
  much: number;
  /** Nobody else leads it now, such as a trip. */
  free: boolean;
  /** Where two are close to each other: the one that the button means. Without it, the one that somebody stands at. */
  means?: string;
}
/** What the player does now, instead of what the stick says. */
export interface Lead {
  x: number;
  y: number;
  z: number;
  turn: number;
  hidden: boolean;
  /** Something carries it, so its legs don't walk. */
  rides?: boolean;
}
export interface WaysOptions {
  scene: PlaceScene;
  ways: readonly Ready[];
  pictures: Record<string, T.Texture>;
  calm: boolean;
  /** How much of the street behind it is here, from 0 to 1. */
  share(to: string): number;
  /** What the player does with its whole body. */
  over(make: ((o: Doer) => Doing) | null): void;
}

/**
 * All the ways through of a place. They share one way of waiting: it wakes when someone comes close, from whatever side,
 * and moves on as the street behind it comes. Once it is open one goes in with a step, or with the button. Nobody is
 * pulled in. What has to be opened first stays closed until somebody asks for that, or walks against it.
 */
export class Ways {
  readonly group = new T.Group();
  readonly #o: WaysOptions;
  readonly #kit: Kit;
  readonly #all: Standing[];
  #t = 0;
  #idle = 0;
  /** The one that somebody stands at. */
  #here: Standing | null = null;
  #acts: Standing | null = null;
  /** Someone asked to go in, and it isn't open yet. */
  #wants: string | null = null;
  /** Someone asked to open it, and stays outside. */
  #opens: string | null = null;
  /** For how long that is, in seconds. */
  #since = 0;
  #again = false;
  /** How far aside the camera stands, to keep the player in the picture. */
  #aside = 0;
  /** For how long somebody has been walking against it, in seconds. */
  #pushes = 0;
  #look = 0;
  /** The one that it looks at, or has just looked at. */
  #looks: Standing | null = null;
  #gone: Going | null = null;
  readonly #brought = new Set<string>();

  constructor(o: WaysOptions) {
    this.#o = o;
    this.#kit = new Kit(o.scene, o.pictures);
    this.#all = o.ways.map((w) => {
      const place = new T.Matrix4().makeRotationY(w.turn).setPosition(w.x, 0, w.z);
      const seen = arrivals[w.to]?.seen ?? NOWHERE;
      const { ends, mouth = [0, w.kind.hole[0], 0] } = w.kind;
      const arrives = ends
        ? place
            .clone()
            .multiply(new T.Matrix4().makeRotationY(ends[3]).setPosition(ends[0], ends[1], ends[2]))
        : place;
      const far = new Far(arrives, seen, ends ? 0 : w.kind.beyond, w.kind.light);
      const way = w.kind.build(this.#kit, far, place);
      place.decompose(way.group.position, way.group.quaternion, way.group.scale);
      way.group.updateMatrixWorld(true);
      this.group.add(way.group);
      return {
        o: w,
        crossing: crossingOf(w),
        way,
        far,
        iris: new Iris(this.#kit, far, w.kind.light),
        place,
        colour: colour(w.kind.light),
        mid: new T.Vector3(0, w.kind.hole[0], 0).applyMatrix4(place),
        mouth: new T.Vector3(...mouth).applyMatrix4(place),
        locked: !!(w.locked || w.waits),
        beside: false,
        doing: way.act ? (d: Doer) => (way.act as NonNullable<Way["act"]>)(d) : null,
        s: {
          t: 0,
          dt: 0,
          near: 0,
          load: 0,
          open: 0,
          through: 0,
          acts: false,
          hurry: false,
          calm: o.calm,
          pixels: 1000,
          who: { x: 0, z: 9 },
        },
      };
    });
    this.group.add(this.#kit.lies(contacts(this.group)));
    // Once, asleep, so that nothing of it has to be made later.
    this.step(0, { x: 1e4, z: 1e4, turn: 0, much: 0, free: true }, 1000);
  }
  /** The scenes that lie over the picture, for whoever builds the programs of the graphics chip. */
  get scenes() {
    return this.#all.map((s) => s.iris.scene);
  }
  has(to?: string) {
    return this.#all.some((s) => s.o.to === to && !s.o.sleeps);
  }
  /** How far before it one stands who has come out of it. */
  out(to: string) {
    const s = this.#all.find((a) => a.o.to === to);
    return s && !s.o.sleeps ? [s.o.kind.out ?? COMES] : [];
  }
  /** Nobody may know of it now: it is a secret, and it isn't open. */
  hidden(to?: string) {
    return this.#all.some((s) => s.o.to === to && s.locked);
  }
  /** The one that is a secret here. */
  get secret(): string | null {
    return this.#all.find((s) => s.o.locked && !s.o.sleeps)?.o.to ?? null;
  }
  door(to: string): Door | null {
    const s = this.#all.find((a) => a.o.to === to && a.o.locked && !a.o.sleeps);
    if (!s) return null;
    return {
      get open() {
        return s.s.open * soft(0, 0.6, s.s.near);
      },
      get beside() {
        return s.beside;
      },
      unlock: () => {
        s.locked = false;
      },
      lock: () => {
        s.locked = true;
      },
    };
  }
  /** It is closed, and the game of this place hasn't opened it yet. */
  waits(to: string) {
    return this.#all.some((s) => s.o.to === to && s.o.waits && s.locked);
  }
  /** It isn't closed any more, for good. */
  unlock(to: string) {
    for (const s of this.#all)
      if (s.o.to === to && s.locked) {
        s.locked = false;
        s.way.opens?.();
      }
  }
  /** Closed again, where the way out isn't there for a while, such as a lift that one rides further down. */
  lock(to: string) {
    for (const s of this.#all) if (s.o.to === to && s.o.waits && this.#gone?.s !== s) s.locked = true;
  }
  /** What opens it, as long as it is closed. Before a secret one has to find out something first. */
  tool(to: string): Tool | undefined {
    const s = this.#all.find((a) => a.o.to === to);
    return s && (s.locked || !(s.way.ready?.() ?? true)) ? s.o.kind.tool : undefined;
  }
  show(to: string, view: T.Texture) {
    for (const s of this.#all) if (s.o.to === to) s.far.show(view);
  }
  /** The other pictures that they show, which come after all that is seen through them. */
  get more() {
    return this.#all.flatMap(({ way }) => way.shows ?? []);
  }
  /** What comes only once one can walk, each ready to be added to the place, and each only once. `here`: its street is. */
  brings(bring: Bring, here: (to: string) => boolean): (() => Promise<T.Object3D>)[] {
    return this.#all.flatMap(({ way, o }) => {
      if (!way.brings || o.sleeps || this.#brought.has(o.to) || !here(o.to)) return [];
      this.#brought.add(o.to);
      return [() => way.brings?.(bring) as Promise<T.Object3D>];
    });
  }
  /** Where a player waits for the way to a place. */
  spot(to: string): [number, number] | null {
    const s = this.#all.find((a) => a.o.to === to);
    if (!s) return null;
    const [x, z] = s.o.kind.stand;
    const p = v.set(x, 0, z).applyMatrix4(s.place);
    return [p.x, p.z];
  }
  /** Which way through somebody stands at. */
  at(): string | null {
    return this.#here?.o.to ?? null;
  }
  /** One jumps into it, and doesn't walk. */
  leaps(to: string) {
    return !!this.#all.find((s) => s.o.to === to)?.o.kind.leaps;
  }
  /** Somebody wants to go in as soon as it is open. Whoever asks again doesn't want to wait for the show. */
  enter(to: string) {
    this.#again = this.#wants === to && this.#here?.o.to === to;
    this.#wants = to;
  }
  /** Somebody asked for that already. */
  wants(to: string) {
    return this.#wants === to;
  }
  /** Somebody wants it to be opened with its tool, and then it waits for them. Whoever asks again is in a hurry. */
  open(to: string) {
    this.#again = this.#opens === to && this.#here?.o.to === to;
    this.#opens = to;
    this.#since = 0;
  }
  /** The street that one is going into now. */
  get going() {
    return this.#gone?.s.o.to ?? null;
  }

  /** Moves everything on. What comes back leads the player, or is null, and then the stick does. */
  step(dt: number, who: Walker, pixels: number): Lead | null {
    this.#t += dt;
    this.#kit.time.value = this.#o.calm ? 0 : this.#t;
    this.#idle = who.much > 0.1 || !who.free ? 0 : this.#idle + dt;
    this.#here = this.#gone?.s ?? null;
    let lead: Lead | null = null;
    for (const s of this.#all) {
      const p = v.set(who.x, 0, who.z).applyMatrix4(m.copy(s.place).invert());
      const show = s.s;
      Object.assign(show, { t: this.#t, dt, pixels });
      show.who = { x: p.x, z: p.z };
      const far = Math.hypot(p.x, p.z);
      const rides = this.#gone?.s === s && !!s.o.kind.pace;
      const shut = s.o.sleeps || s.locked;
      // Fully awake where its button comes, on whatever side that is.
      const edge = farFrom(s.crossing, who.x, who.z) - (s.crossing.reach ?? REACH);
      s.beside = edge < LEAVES;
      // And a little from wherever the button means it.
      const meant = s.crossing.calls && who.means === s.o.to ? MEANT : 0;
      const near = shut ? 0 : rides ? 1 : Math.max(soft(WAKES, AWAKE, far), soft(1.2, -0.2, edge), meant);
      show.near = this.#o.calm ? Math.round(near) : show.near + (near - show.near) * (1 - Math.exp(-dt * 6));
      if ((shut || far > WAKES) && show.near < 0.02) show.near = 0;
      s.far.step(dt);
      const [sx, sz] = s.o.kind.stand;
      const mine = !this.#gone && !shut && (who.means ?? s.o.to) === s.o.to;
      const at = mine && Math.hypot(p.x - sx * 0.5, p.z - sz) < (s.o.kind.reach ?? 1.75) && p.z > 0.2;
      if (at) this.#here = s;
      const got = this.#wait(s, dt, at, mine && edge < 0, who);
      if (got) lead = got;
      s.way.step(show);
    }
    if (this.#wants && this.#wants !== this.at()) this.#wants = null;
    // Whoever walks on leaves it as it is, also when the hand was still on the stick as they asked.
    this.#since += dt;
    const on = this.#idle > 0 || this.#since < 0.6;
    if (this.#opens && (!on || this.#opens !== this.at() || !this.tool(this.#opens))) this.#opens = null;
    if (!this.#wants && !this.#opens) this.#again = false;
    if (this.#gone) return this.#go(dt, this.#gone);
    const looks = !!this.#here && (this.#idle > IDLE || !!this.#wants || !!this.#opens);
    this.#look = clamp(this.#look + ((looks ? dt : -dt * 1.6) / LOOKS) * (this.#o.calm ? 99 : 1));
    return lead;
  }
  /** The wait at one of them. `at`: somebody stands before it. `near`: they are at it, on whatever side. */
  #wait(s: Standing, dt: number, at: boolean, near: boolean, who: Walker): Lead | null {
    const { s: show, o } = s;
    if (this.#gone) return null;
    const share = this.#o.share(o.to);
    if (show.near === 0) {
      show.load = show.open = 0;
      if (this.#acts === s) {
        this.#acts = null;
        this.#o.over(null);
      }
    }
    const pushes =
      at && who.much > 0.3 && Math.cos(who.turn - o.turn) < -0.6 && show.who.z < o.kind.stand[1] + 0.35;
    const wants = at && this.#wants === o.to;
    const opens = at && this.#opens === o.to;
    if (at) this.#pushes = pushes ? this.#pushes + dt : 0;
    // Who only ran up to it stands against it for a moment. Who goes on wants to be through.
    show.hurry = share >= 1 && (this.#pushes > HURRY || ((wants || opens) && (this.#again || this.#o.calm)));
    if (at || near || show.load > 0) {
      const quick = show.hurry ? 2.5 : 1;
      show.load = Math.max(show.load, Math.min(share, show.load + (dt * quick) / o.kind.least));
    }
    if (share >= 1 && show.load >= 1 && (s.way.ready?.() ?? true) && (at || near || show.open > 0))
      show.open = Math.min(1, show.open + dt / OPENING);
    // What one opens with a tool waits until somebody asks for it.
    show.acts = at && (wants || opens || (this.#idle > IDLE && !this.tool(o.to)));
    // It may still hold something when one walks on, so this ends only once nobody is near.
    if ((show.acts || show.hurry) && s.doing && this.#acts !== s) {
      this.#acts = s;
      this.#o.over(s.doing);
    }
    if (show.open >= 1 && ((pushes && this.#pushes > TURNS) || wants)) {
      this.#gone = { s, k: 0, x: show.who.x, z: show.who.z };
      // Nobody comes back to the others, and the next street needs the room.
      for (const { way, far } of this.#all)
        if (far !== s.far && !way.group.visible) {
          far.forget();
          way.shows?.far.forget();
        }
      return null;
    }
    if (!show.acts) return null;
    const to = s.way.lead ? s.way.lead(show) : o.kind.stand;
    if (!to) return null;
    const p = v.set(to[0], 0, to[1]).applyMatrix4(s.place);
    const face = v2.copy(s.mid);
    return {
      x: p.x,
      y: 0,
      z: p.z,
      turn: Math.atan2(face.x - p.x, face.z - p.z),
      hidden: false,
    };
  }
  /** On the way through. */
  #go(dt: number, g: Going): Lead {
    const { kind, turn } = g.s.o;
    g.k = Math.min(1, g.k + dt / (this.#o.calm ? 0.35 : (kind.pace?.long ?? THROUGH)));
    g.s.s.through = g.k;
    g.s.s.acts = false;
    // From standing to walking, and to standing again on the other side.
    const p = (kind.step ?? through(kind.beyond))(kind.pace ? g.k : eased(g.k), [g.x, g.z]);
    const w = v.set(p.x, p.y, p.z).applyMatrix4(g.s.place);
    return { x: w.x, y: w.y, z: w.z, turn: turn + (p.turn ?? Math.PI), hidden: !!p.hidden, rides: p.rides };
  }
  /** The light that falls out of the one that is awake, on the stones and on whoever stands there. */
  get light(): { at: T.Vector3; colour: T.Color; much: number } | null {
    const first = (a: Standing, b: Standing) => (b.s.near > a.s.near + 0.01 ? b : a);
    const s = this.#gone?.s ?? this.#here ?? this.#all.reduce(first, this.#all[0] as Standing);
    if (!s?.s.near) return null;
    const { near, load, open } = s.s;
    // It stays behind with the street that one leaves.
    const much = (0.25 * near + 0.75 * load + 0.5 * open) * (1 - soft(0.35, 0.7, this.#gone?.k ?? 0));
    return { at: v2.set(0, s.o.kind.hole[0], SHINES).applyMatrix4(s.place), colour: s.colour, much };
  }
  /** Right before the picture of the place is drawn, once the camera stands. */
  before(gl: T.WebGLRenderer, scene: T.Scene, eye: T.PerspectiveCamera) {
    // Whoever is behind it sees only its back.
    for (const { way, s, place } of this.#all)
      if (s.near > 0 && s.through < 0.5 && v.copy(eye.position).applyMatrix4(m.copy(place).invert()).z > 0)
        way.look?.(gl, scene, eye);
      else way.forget?.();
  }
  /** Everything has been gone through: only the new street is left on the screen. */
  get done() {
    return !!this.#gone && this.#gone.k >= 1;
  }

  /** The camera leaves the player's back, and shows the wait. Then it goes along to where the new street is seen from. */
  camera(eye: T.PerspectiveCamera) {
    this.#view(eye);
    this.#seen(eye);
  }
  /** Those that are far away. Wet ground hardly shows them, so they aren't drawn a second time for it. */
  far(eye: T.Camera): T.Object3D[] {
    const { elements: m } = eye.matrixWorld;
    return this.#all
      .filter(({ mid }) => Math.hypot(mid.x - (m[12] ?? 0), mid.z - (m[14] ?? 0)) > SHOWN)
      .map((s) => s.way.group);
  }
  /** What is out of the picture isn't drawn at all. */
  #seen(eye: T.PerspectiveCamera) {
    frustum.setFromProjectionMatrix(m.multiplyMatrices(eye.projectionMatrix, eye.matrixWorldInverse));
    for (const s of this.#all) s.way.group.visible = frustum.intersectsSphere(ball.set(s.mid, TALLEST));
  }
  #view(eye: T.PerspectiveCamera) {
    const g = this.#gone;
    const s = g?.s ?? this.#here ?? this.#acts ?? this.#looks;
    this.#looks = this.#look > 0 ? s : null;
    if (!s || (!g && this.#look <= 0)) {
      eye.updateMatrixWorld(true);
      return;
    }
    const own = eye.fov;
    const shot = s.o.kind[eye.aspect < 1 ? "tall" : "wide"];
    const k = this.#look * this.#look * (3 - 2 * this.#look);
    if (k > 0) {
      // It keeps the player in the picture, who may have to fetch something beside it.
      if (!g) this.#aside = clamp(s.s.who.x - s.o.kind.stand[0], -1.1, 1.1) * (eye.aspect < 1 ? 0.72 : 0.25);
      const { pace } = s.o.kind;
      const after = g && pace ? pace.aside * soft(0, pace.opens * 0.7, g.k) : 0;
      stands(shot, s.place, other, this.#aside + after);
      blend(eye, other, k);
    }
    if (g) {
      const { pace } = s.o.kind;
      const to = pace ? soft(pace.opens - 0.1, pace.open, g.k) : soft(0.12, OPEN, g.k);
      s.far.eye(other, eye.aspect < 1);
      other.fov = own;
      blend(eye, other, to);
    }
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld(true);
  }
  /** The new street over the picture, once one is on the way. True: the player has to be drawn over it again. */
  draw(gl: T.WebGLRenderer, eye: T.PerspectiveCamera): boolean {
    const g = this.#gone;
    if (!g) return false;
    const { pace } = g.s.o.kind;
    const much = soft(pace?.opens ?? OPENS, pace?.open ?? OPEN, g.k);
    if (much > 0) {
      const auto = gl.autoClear;
      gl.autoClear = false;
      g.s.iris.draw(gl, eye, g.s.mouth, g.s.o.kind.hole[1], much);
      gl.autoClear = auto;
    }
    return true;
  }
  dispose() {
    for (const s of this.#all) {
      s.way.forget?.();
      letGo(s.way.group);
      s.iris.dispose();
    }
  }
}
/** The dark under all of them, drawn in one go. The wet ground doesn't mirror it. */
function contacts(all: T.Object3D) {
  const each: T.Mesh[] = [];
  all.traverse((o) => {
    if (o instanceof T.Mesh && o.name === CONTACT) each.push(o);
  });
  const it: T.Mesh = contact(1, 1);
  it.position.y = 0;
  if (each.length) {
    it.geometry.dispose();
    it.geometry = mergeGeometries(
      each.map((o) => {
        o.updateWorldMatrix(true, false);
        return o.geometry.clone().applyMatrix4(o.matrixWorld);
      }),
    );
    for (const o of each) letGo(o);
  } else it.visible = false;
  return it;
}
/** A way that leads nowhere yet. */
const NOWHERE = { high: 2, back: 5, tilt: 0, deep: 14, tall: 0.65, wide: 1.57 };
/** It starts and ends softly, and is even between. */
const eased = (k: number) => {
  const [a, b] = [0.2, 0.25];
  const top = 1 / (1 - (a + b) / 2);
  if (k < a) return (top * k * k) / (2 * a);
  if (k > 1 - b) return 1 - (top * (1 - k) ** 2) / (2 * b);
  return top * (k - a / 2);
};
const through =
  (beyond: number) =>
  (k: number, [x, z]: readonly [number, number]): Step => ({
    x: x * (1 - soft(0, 0.6, k)),
    y: 0,
    z: z + (-beyond - z) * k,
  });
/** The camera of a shot, in the world. */
function stands(shot: Shot, place: T.Matrix4, out: T.PerspectiveCamera, aside: number) {
  out.position.set(shot.from[0] + aside, shot.from[1], shot.from[2]).applyMatrix4(place);
  out.lookAt(v2.set(shot.to[0] + aside, shot.to[1], shot.to[2]).applyMatrix4(place));
  out.fov = shot.fov;
}
function blend(eye: T.PerspectiveCamera, to: T.PerspectiveCamera, k: number) {
  eye.position.lerp(to.position, k);
  eye.quaternion.slerp(to.quaternion, k);
  eye.fov += (to.fov - eye.fov) * k;
}
const [v, v2] = [new T.Vector3(), new T.Vector3()];
const m = new T.Matrix4();
const [frustum, ball] = [new T.Frustum(), new T.Sphere()];
const other = new T.PerspectiveCamera();
