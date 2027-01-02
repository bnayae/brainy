import * as T from "three";
import { characterById, type Player, summon } from "../characters";
import { cast } from "../characters/cast";
import { type Blow, type Doer, type Doing, Strike } from "../characters/strike";
import { type Lies, Stones } from "../forge/stones";
import { Moves } from "../physics/moves";
import { Circles } from "../physics/rings";
import { type Word, Words } from "../physics/words";
import type { Live, Stage, View } from "../town/live";
import { Bird } from "./bird";
import { atRest, LitOne, Weary, type Work, Works } from "./body";
import { Casts, Chips } from "./casts";
import { Hall } from "./hall";
import { BACK } from "./hard";
import { type Kind, type Lanterns, Lights } from "./light";
import { Gate, Thing } from "./moving";
import { Faint, Notes } from "./notes";
import { arrange, CREWS, DIG, type HallName, listensAt, mine, PLAN, ROOMS, STANDS, spots } from "./place";
import { Passing } from "./ride";
import { Dust, Gas, Glows, Hearth, Shaft } from "./shine";
import { Song } from "./song";
import { fronts, views } from "./views";
import { airWay, songWay } from "./ways";
import { Wind } from "./wind";

/** How the wind goes now, as the game worked it out. */
export interface Blows {
  fire: "near" | "far" | null;
  big: boolean;
  shut: boolean;
  short: number;
  crews: number;
}
/** What is seen when nothing moves, for whoever comes back to the middle of it. */
export interface Scene {
  hall: HallName;
  blows: Blows;
  /** The feather lies under the shaft. */
  feather?: boolean;
  /** Where her cage is, and how she is. */
  cage?: "table" | "hand";
  tired?: boolean;
  /** Which doors of the tunnels are closed, and whether the wind already carried the gas away. */
  doors?: readonly number[];
  blowsIn?: readonly number[];
  clean?: boolean;
  /** One sees the gas, though it has no colour. */
  gas?: boolean;
  /** In which tunnel it hides, from left to right, and the other two, where one listens first. */
  hides?: number;
  /** What a point at the side tells about. */
  idea?: string | null;
}
/** The green stones that they dig out for the forge, before their feet: in the picture of an upright screen too. */
const FOUND: readonly (Lies & { at: [number, number, number] })[] = [
  { what: "malachite", at: [3.84, 0.13, -12.02], turn: 0.5, size: 0.56 },
  { what: "malachite", at: [4.42, 0.03, -12.2], turn: 2.3, size: 0.46 },
  { what: "malachite", at: [3.0, 0.03, -12.3], turn: 4.1, size: 0.42 },
];
export const STILL: Blows = { fire: null, big: false, shut: false, short: 0, crews: 0 };

const mix = (a: number, b: number, k: number) => a + (b - a) * k;
const ease = (k: number) => k * k * (3 - 2 * k);
const clamp01 = (k: number) => Math.min(1, Math.max(0, k));
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));
/** How big she and her cage are next to life: a canary is small, and one has to see her sing. */
const BIG = 1.3;
/** From the floor of the cage to the top of its handle, and to where she sits. */
const HANDLE = 0.655;
const PERCH = 0.1075;
/** The dark at the back of her cage, so that she stands out from across the hall, whatever is behind it. */
function behind() {
  const m = new T.Mesh(
    new T.PlaneGeometry(0.5, 0.4),
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader:
        "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){vec2 a=abs(q);gl_FragColor=vec4(.055,.035,.10,.74*smoothstep(1.,.72,a.x)*smoothstep(1.,.70,a.y));}",
    }),
  );
  m.position.set(0, 0.245, -0.186);
  m.renderOrder = 1;
  return m;
}
/** A bed of straw on the floor of the cage, where it is soft to come down. It also lifts her over the edge of the ring. */
function straw() {
  const [at, hue]: [number[], number[]] = [[], []];
  let seed = 11;
  const any = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const high = (x: number, z: number) =>
    0.039 + 0.026 * Math.max(0, 1 - (x / 0.25) ** 4) * Math.max(0, 1 - (z / 0.18) ** 4);
  for (let i = 0; i < 210; i++) {
    const [x, z, a] = [(any() * 2 - 1) * 0.225, (any() * 2 - 1) * 0.165, any() * 6.28];
    const [long, wide] = [0.035 + 0.05 * any(), 0.0035 + 0.003 * any()];
    const [c, s] = [Math.cos(a), Math.sin(a)];
    const y = high(x, z) - 0.012 * any() * any();
    const end = (k: number, w: number) => {
      const [u, v] = [x + c * long * k - s * wide * w, z + s * long * k + c * wide * w];
      return [
        Math.max(-0.247, Math.min(0.247, u)),
        y + (k > 0 ? 0.006 * any() : 0),
        Math.max(-0.186, Math.min(0.186, v)),
      ];
    };
    const [p, q, r, t] = [end(-0.5, -1), end(-0.5, 1), end(0.5, 1), end(0.5, -1)] as const;
    at.push(...p, ...q, ...r, ...p, ...r, ...t);
    const k = 0.55 + 0.45 * any();
    for (let j = 0; j < 6; j++) hue.push(k * (j === 0 || j === 3 || j === 5 ? 0.55 : 1));
  }
  const g = new T.BufferGeometry();
  g.setAttribute("position", new T.Float32BufferAttribute(at, 3));
  g.setAttribute("hue", new T.Float32BufferAttribute(hue, 1));
  return new T.Mesh(
    g,
    new T.ShaderMaterial({
      side: T.DoubleSide,
      vertexShader:
        "attribute float hue;varying float h;void main(){h=hue;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying float h;void main(){gl_FragColor=vec4(mix(vec3(.25,.13,.09),vec3(.80,.56,.27),h),1.);}",
    }),
  );
}
const MIDDLE = new T.Vector3(...DIG);
/** In the other hall nobody works. */
const NOBODY = new Casts(MIDDLE, 0, [0, 0, 0]);
/** From how far one sees those who dig, in metres. */
const SEES = 8.6;
/** Where the feather comes to lie beside the ring of stones, flat on the floor. */
const LIES = { x: 0.72, y: 0.07, z: 1.75, turn: [-1.42, 0, 0.95] as [number, number, number] };
const DEEP = { from: 200, to: 240 };

/** What happens in the mine. It knows nothing about right and wrong: the game says what to show. */
export class Mine implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings: Circles;
  /** Told at every picture, for whoever has to look where the player is. */
  every: (() => void) | null = null;
  /** Puts the player somewhere else at once (town.ts). */
  put: ((x: number, z: number, turn: number, view: View) => void) | null = null;
  /** Where the player is now. */
  where: (() => { x: number; z: number }) | null = null;
  /** Another view, in the middle of something that is shown. */
  look: ((view: View) => void) | null = null;
  readonly lights: Lights;
  readonly song: Song;
  readonly #o: Stage;
  readonly #moves = new Moves();
  readonly #halls: Record<HallName, Hall>;
  readonly #all: Record<HallName, T.Group>;
  readonly #glows: Record<HallName, Glows>;
  /** The lanterns of the crews. */
  readonly #lanterns: Glows;
  readonly #kinds: Record<HallName, Kind[]>;
  readonly #shaft: Shaft;
  readonly #hatch: Shaft;
  readonly #hearths: Record<"near" | "far", Hearth>;
  readonly #dust: Record<HallName, Dust>;
  readonly #wind: Wind;
  readonly #gate: Gate;
  readonly #doors: Gate[];
  readonly #feather: Thing;
  readonly #cage: Thing;
  /** Where they dig: the rock, the cart and the lantern, the shadows of whoever works there, and what flies at a blow. */
  readonly #dig: Thing;
  readonly #casts = new Casts(MIDDLE, 3.6, [4.95, 1.25, -12.6]);
  /** The thin bars of the cage. */
  readonly #bars: Thing;
  readonly bird: Bird;
  readonly #notes = new Notes();
  readonly #faint = new Faint(this.#notes.map);
  readonly #gas: Gas;
  readonly #passing: Passing;
  readonly #words = new Words();
  readonly #work: Work = atRest();
  readonly #me: LitOne;
  /** Those who dig. */
  #crew: { who: Player; x: number; y: number; z: number; turn: number; strikes: T.Vector3; chips: Chips; weary: { value: number }; blow: Blow; strike: Doing | null; lit: LitOne; pick: Thing; time: number; make: Doer | null; well: boolean }[] = []; // biome-ignore format: in a line
  /** How many crews there are now, and how much air each of them has. */
  #there = 2;
  #gone = false;
  readonly #bin = new AbortController();

  // What is there now.
  #hall: HallName = "air";
  #blows: Blows = STILL;
  #levels: Partial<Record<Kind, number>> = {};
  #cageAt: "table" | "hand" = "table";
  #sway = new T.Vector2();
  #swing = new T.Vector2();
  #was = new T.Vector3();
  #hung = false;
  #idea: string | null = null;
  /** While the wind is shared out: how much of it each crew has, from 0 to 1. */
  #shared: number[] | null = null;
  /** In which tunnel the gas hides. */
  #hides = 2;
  #depth: number | null = null;
  #oxygen = 0;
  #valve = 0;
  /** How far the round door of the cage is open. */
  #gap = 1;

  constructor(o: Stage, mixer: () => { context: AudioContext; out: AudioNode } | null) {
    this.#o = o;
    const { scene, tex, data, parts, calm } = o;
    const lanterns = (data as unknown as { mine: { lanterns: Lanterns } }).mine.lanterns;
    this.lights = new Lights(lanterns);
    this.song = new Song(mixer);
    this.rings = new Circles({ spots, stands: STANDS, arrange: arrange as never, high: 0.2 });
    const { time } = this.lights;
    const { near, far, lift, tunnels } = PLAN;
    this.#halls = {
      air: new Hall("air", parts, tex, this.lights, lift.air, this.#casts),
      song: new Hall("song", parts, tex, this.lights, lift.song, NOBODY),
    };
    this.#glows = {
      // The first of the crews has its own lantern now (`CREWS`).
      air: new Glows([...lanterns.air, ...lanterns.crew.slice(1)], 1.5, time),
      song: new Glows([...lanterns.song, ...lanterns.inner], 1.5, time),
    };
    this.#lanterns = new Glows(
      CREWS.map((c) => c.lamp),
      1.5,
      time,
    );
    this.#kinds = {
      air: [...lanterns.air.map((): Kind => "lamps"), ...lanterns.crew.slice(1).map((): Kind => "crew")],
      song: [...lanterns.song.map((): Kind => "lamps"), "left", "middle", "right"],
    };
    this.#shaft = new Shaft(near.x, near.z, 1.42, 9, time, [0.34, 0.6, 1]);
    this.#hatch = new Shaft(lift.song.x, lift.song.z, 1.2, 8, time, [0.34, 0.6, 1]);
    this.#hearths = { near: new Hearth(near.x, near.z, time), far: new Hearth(far.x, far.z, time) };
    this.#dust = {
      air: new Dust(time, new T.Vector3(near.x, 0, near.z), lanterns.air),
      song: new Dust(time, new T.Vector3(lift.song.x, 0, lift.song.z), lanterns.song),
    };
    this.#wind = new Wind(time);
    this.#gate = new Gate(parts, tex, PLAN.short.x, PLAN.short.z + 0.36);
    this.#doors = tunnels.map((t) => new Gate(parts, tex, t.x, t.z + 0.36, 0.84, 0.905));
    this.#feather = new Thing(parts, ["feather"], tex, { soft: 0.5 });
    this.#feather.group.scale.setScalar(2.1);
    this.#dig = new Thing(parts, ["dig"], tex, {
      paint: "dig",
      casts: this.#casts,
      middle: [0, 1, 0.3],
      soft: 0.3,
    });
    this.#dig.group.position.set(...DIG);
    this.#cage = new Thing(parts, ["cage", "valve", "gate"], tex, {
      middle: [0, 0.25, 0.05],
      line: 0.0032,
      rim: 1,
    });
    this.#bars = new Thing(parts, ["bars"], tex, {
      middle: [0, 0.25, 0.05],
      line: 0.0026,
      fades: true,
      rim: 1,
    });
    this.#cage.group.add(this.#bars.group);
    this.#cage.part("valve").position.set(0.222, 0.525, 0);
    this.#cage.part("gate").position.set(-0.146, 0.222, 0.172);
    this.#cage.group.scale.setScalar(BIG);
    this.bird = new Bird(parts, tex, calm);
    this.bird.group.position.y = PERCH;
    this.bird.group.scale.setScalar(1.65);
    this.#cage.group.add(this.bird.group, behind(), straw());
    this.bird.happens = (what) => {
      if (what === "lands") this.song.thud();
      else this.song.crack(what === "cracks" ? 1 : what === "fails" ? 0.35 : 0.5);
      if (what === "cracks" || what === "asks") this.#faint.burst();
    };
    this.#gas = new Gas(time);
    this.#gas.hides(tunnels[2]);
    this.#passing = new Passing(tex.stone);

    const group = (...all: T.Object3D[]) => new T.Group().add(...all);
    this.#all = {
      air: group(
        this.#halls.air.group,
        this.#glows.air.mesh,
        this.#lanterns.mesh,
        this.#shaft.mesh,
        this.#hearths.near.group,
        this.#hearths.far.group,
        this.#dust.air.mesh,
        this.#gate.group,
        this.#feather.group,
      ),
      song: group(
        this.#halls.song.group,
        this.#glows.song.mesh,
        this.#hatch.mesh,
        this.#dust.song.mesh,
        ...this.#doors.map((d) => d.group),
        this.#gas.mesh,
      ),
    };
    this.glows.push(
      this.#all.air,
      this.#all.song,
      this.#halls.air.lift,
      this.#halls.song.lift,
      this.#wind.group,
      this.#cage.group,
      this.#dig.group,
      this.#notes.mesh,
      this.#faint.mesh,
      this.#passing.mesh,
      this.#words.group,
    );
    scene.scene.add(...this.glows);
    this.#me = new LitOne(() => this.#player());
    this.#enter("air");
    void this.#people();
  }
  /** Whoever plays is the one that the place itself put there. */
  #player() {
    const own = new Set<T.Object3D>(this.#crew.map((c) => c.who.group));
    let found: T.Object3D | null = null;
    for (const o of this.#o.scene.scene.children) {
      if (own.has(o) || this.glows.includes(o)) continue;
      o.traverse((m) => {
        if (!found && m instanceof T.SkinnedMesh) found = o;
      });
      if (found) break;
    }
    return found;
  }
  /** Those who dig come after the hall itself, and nobody waits for them. */
  async #people() {
    await wait(900);
    const me = this.plays?.() ?? "decoder";
    const { from, ...colours } = mine.people;
    const paint = { inked: false, light: new T.Vector3(...from), shadow: 0, ...colours };
    const [third, second, fourth, first] = cast(me);
    for (const [i, id] of [first, second, third, fourth].entries()) {
      const a = CREWS[i];
      if (this.#gone || !a || !id) return;
      const [x, y, z] = a.stands;
      try {
        const is = characterById(id);
        const alone = {
          ...is,
          id: `${is.id}-guest`,
          power: { kind: "kick" as const, color: is.power.color },
        };
        const who = await summon(alone, paint, () => this.#o.calm, this.#bin.signal, undefined, true);
        if (this.#gone) return who.dispose();
        who.gather();
        const { lighter } = await import("./lighter");
        const bodies: T.SkinnedMesh[] = [];
        who.group.traverse((o) => {
          // The shadow on the ground is a soft one, as of everything here.
          if ((o as T.Mesh).renderOrder === 2) o.layers.disableAll();
          else if (o instanceof T.SkinnedMesh) bodies.push(o);
        });
        // They are seen from across their chamber, so neither they nor the ink around them need all of their triangles.
        for (const o of bodies) {
          const ink = !!(o.material as T.ShaderMaterial).uniforms?.out_;
          o.geometry = await lighter(o.geometry, ink ? 0.34 : 0.4);
        }
        if (this.#gone) return who.dispose();
        const blow: Blow = { at: new T.Vector3(), there: 0, swing: 0, up: 0, flash: 0 };
        const pick = new Thing(this.#o.parts, ["pick"], this.#o.tex);
        const strikes = new T.Vector3(...a.strikes);
        const one = { who, x, y, z, turn: a.turn, strikes, chips: new Chips(strikes, a.side), weary: { value: 1 }, blow, strike: null, lit: new LitOne(() => who.group, 300), pick, time: i * 2.3, make: null, well: true }; // biome-ignore format: in a line
        this.#crew.push(one);
        const under = new T.Mesh(
          new T.CircleGeometry(0.62, 24).rotateX(-Math.PI / 2),
          new T.ShaderMaterial({
            transparent: true,
            depthWrite: false,
            vertexShader:
              "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
            fragmentShader:
              "varying vec2 q;void main(){float r=length(q);gl_FragColor=vec4(.02,.015,.03,.62*pow(max(1.-r,0.),1.4));}",
          }),
        );
        under.position.set(x, y + 0.035, z);
        who.group.add(under);
        who.group.visible = pick.group.visible = this.#hall === "air";
        this.#o.scene.scene.add(who.group, pick.group, one.chips.mesh);
        this.glows.push(who.group, pick.group, one.chips.mesh);
      } catch (e) {
        if (!this.#gone) console.warn("Those who dig can't come:", e);
      }
    }
  }
  /** Who plays, so that one doesn't meet oneself. */
  plays: (() => string) | null = null;

  /** From here on one is in this hall. */
  #enter(hall: HallName) {
    this.#hall = hall;
    this.lights.hall = hall;
    this.lights.all.value = 1;
    for (const h of ["air", "song"] as const) {
      this.#all[h].visible = h === hall;
      this.#halls[h].lift.visible = h === hall;
      this.#all[h].position.y = 0;
    }
    for (const c of this.#crew) c.who.group.visible = c.pick.group.visible = hall === "air";
    this.#cage.group.visible = hall === "song";
    this.#passing.mesh.visible = false;
    const { walk } = this.#o.data;
    walk.room = [...ROOMS[hall].room];
    walk.posts.splice(
      0,
      walk.posts.length,
      ...ROOMS[hall].posts.map((p) => [...p] as [number, number, number]),
    );
  }
  /** The lift opens, and whoever plays walks in. */
  boards() {
    this.#opens("air", true);
  }
  /** One may stand in the lift only while it goes. */
  #opens(hall: HallName, on: boolean) {
    const { walk } = this.#o.data;
    walk.room = [...ROOMS[hall].room];
    if (on) walk.room[hall === "air" ? 1 : 0] = hall === "air" ? 7.6 : -7.3;
  }

  // ---- What the game asks for. Each of them is over when it was seen

  /** Where the gas is in this mine. The circles stand before the other two tunnels. */
  #hide(at = this.#hides) {
    if (at === this.#hides) return;
    this.#hides = at;
    this.#gas.hides(PLAN.tunnels[at] ?? PLAN.tunnels[2]);
    const [a = 0, b = 1] = [0, 1, 2].filter((t) => t !== at);
    listensAt(a, b);
  }
  /** At once, without any motion. */
  set(s: Scene) {
    this.#moves.halt();
    this.#hide(s.hides);
    this.#enter(s.hall);
    this.#depth = null;
    this.#shared = null;
    this.#wind.count(null);
    this.#work.push = this.#work.up = 0;
    this.#blow(s.blows, false);
    this.#gate.open = s.blows.shut ? 0 : 1;
    this.#lay(!!s.feather);
    this.#hold(s.cage ?? "table");
    this.bird.tired = !!s.tired;
    this.bird.skip();
    this.#notes.clear();
    this.#doors.forEach((d, i) => {
      d.open = s.doors?.includes(i) ? 0 : 1;
    });
    if (s.hall === "song") this.#into(s.blowsIn ?? [], false);
    this.#gas.much.value = s.gas && !s.clean ? 1 : 0;
    this.#gas.gone.value = s.clean ? 1 : 0;
    this.#idea = s.idea ?? null;
    this.#gap = 1;
    this.#oxygen = 0;
    this.#settle(99);
  }
  /** From what is seen now to another beginning. */
  async to(s: Scene) {
    const same = s.hall === this.#hall;
    this.#moves.halt();
    void this.#stones?.then((it) => {
      if (it) it.group.visible = false;
    });
    if (!same) return this.set(s);
    this.#hide(s.hides);
    this.#notes.clear();
    this.#shared = null;
    this.#wind.count(null);
    this.#blow(s.blows, true);
    this.#hold(s.cage ?? "table");
    this.bird.tired = !!s.tired;
    this.#idea = s.idea ?? null;
    if (s.hall === "song") this.#into(s.blowsIn ?? [], true);
    const was = { gate: this.#gate.open, doors: this.#doors.map((d) => d.open), gas: this.#gas.much.value };
    await this.#move(0.9, (k) => {
      const e = ease(k);
      this.#gate.open = mix(was.gate, s.blows.shut ? 0 : 1, e);
      this.#doors.forEach((d, i) => {
        d.open = mix(was.doors[i] as number, s.doors?.includes(i) ? 0 : 1, e);
      });
      this.#gas.much.value = mix(was.gas, s.gas && !s.clean ? 1 : 0, e);
    });
  }
  /** What was asked for at the forge comes out of the rock. `adds`: into the place. `onLand`: each time that one lies there. */
  async finds(adds: (o: T.Object3D) => Promise<void>, onLand: () => void) {
    this.#stones ??= Stones.load().then(async (it) => {
      if (this.#gone) return it.dispose();
      it.lay(FOUND);
      await adds(it.group);
      return it;
    });
    const it = await this.#stones;
    if (!it || this.#gone) return;
    it.group.visible = true;
    let landed = 0;
    await this.#move(1.5, (k) => {
      it.lay(
        FOUND.flatMap((f, i) => {
          const mine = clamp01(k * 2.2 - i * 0.55);
          if (!mine) return [];
          if (mine >= 1 && i >= landed) {
            landed = i + 1;
            onLand();
          }
          const [x, y, z] = f.at;
          const back = 1 - mine;
          return [
            {
              ...f,
              at: [x + back * 0.25, y + back * 0.75 + Math.sin(mine * Math.PI) * 0.45, z - back * 1.25],
              turn: (f.turn ?? 0) + back * 3,
              flies: mine < 1,
            },
          ];
        }),
      );
    });
  }
  #stones: Promise<Stones | undefined | void> | null = null;
  think(idea: string | null) {
    this.#idea = idea;
  }
  /** Whatever was being shown is over at once, for whoever walks away in the middle of it. */
  halt() {
    this.#moves.halt();
  }
  /** What the player does with its body here. */
  readonly works = (o: Doer): Doing => new Works(o, this.#work);

  /** It falls from high up in the shaft. Nothing pushes it, so it only rocks, and comes down straight. */
  async feather() {
    const f = this.#feather.group;
    f.visible = true;
    const { x, z } = PLAN.near;
    void this.#move(0.6, (k) => {
      this.#work.up = ease(k);
    });
    const at = { x: x + LIES.x, z: z + LIES.z };
    await this.#move(5.2, (k) => {
      const t = k * 5.2;
      const low = Math.min(1, (1 - k) * 7);
      f.position.set(
        at.x + Math.sin(t * 2.3) * 0.2 * low,
        mix(5.4, LIES.y, k),
        at.z + Math.cos(t * 1.9) * 0.09 * low,
      );
      const [tip, spin, roll] = LIES.turn;
      f.rotation.set(
        mix(tip, 0.5 + Math.sin(t * 2.3 + 1.2) * 0.34, low),
        mix(spin, t * 0.35, low),
        mix(roll, Math.cos(t * 2.3) * 0.72, low),
      );
      if (k > 0.75) this.#work.up = (1 - k) * 4;
    });
    this.#lay(true);
    await this.#move(0.7, () => {});
  }
  #lay(there: boolean) {
    const f = this.#feather.group;
    f.visible = there;
    f.position.set(PLAN.near.x + LIES.x, LIES.y, PLAN.near.z + LIES.z);
    f.rotation.set(...LIES.turn);
  }
  /** The fire is lit, or moved, and the wind finds its way. */
  async wind(b: Blows) {
    const turns = this.#blows.fire !== null && b.fire !== this.#blows.fire;
    this.song.rush(3.6, 1);
    if (turns) {
      // First the old fire goes out, and the new one catches.
      this.#levels.fire = this.#levels.other = 0;
      await this.#move(1.1, () => {});
    }
    this.#blow(b, true);
    const flies = this.#feather.group.visible && b.short > 0 ? this.#fly(b) : null;
    await this.#move(turns ? 4.2 : 3.4, () => {});
    await flies;
  }
  /** What lay there goes along with the wind, and shows where it goes. */
  async #fly({ fire }: Blows) {
    const f = this.#feather.group;
    const { curve } = airWay(true, fire === "near");
    const from = f.position.clone();
    const p = new T.Vector3();
    await this.#move(3.2, (k) => {
      curve.getPointAt(mix(0.34, 0.86, ease(k)), p);
      f.position.lerpVectors(from, p, Math.min(1, k * 4));
      f.position.y += Math.sin(k * 21) * 0.06;
      const [tip, spin, roll] = LIES.turn;
      f.rotation.set(tip + k * 11, spin + k * 4, roll + Math.sin(k * 14));
    });
    f.visible = false;
  }
  /** One pushes the door, and the other half comes along. The wind has to go the long way. */
  async door(b: Blows) {
    const w = this.#work;
    const { x, z } = PLAN.short;
    const hinge = new T.Vector3(x + 1.155, 0, z + 0.36);
    await this.#move(0.35, (k) => {
      w.push = ease(k);
      this.#hands(hinge, this.#gate.open);
    });
    await this.#move(2.1, (k) => {
      this.#gate.open = 1 - ease(k);
      this.#hands(hinge, this.#gate.open);
      // Whoever pushes walks with it.
      const a = this.#gate.open * Gate.BACK;
      const [r, off] = [0.92, 0.52];
      this.put?.(
        hinge.x - Math.cos(a) * r + Math.sin(a) * off,
        hinge.z + Math.sin(a) * r + Math.cos(a) * off,
        Math.atan2(-Math.sin(a), -Math.cos(a)),
        views.door,
      );
    });
    this.#blow(b, true);
    this.song.rush(3, 0.8);
    await this.#move(0.5, (k) => {
      w.push = 1 - ease(k);
    });
    await this.#move(1.2, () => {});
    this.look?.(views.crew);
    await this.#move(3.1, () => {});
  }
  /** Where both hands are on the right half while it turns. */
  #hands(hinge: T.Vector3, open: number) {
    const a = open * Gate.BACK;
    const w = this.#work;
    const [cos, sin] = [Math.cos(a), Math.sin(a)];
    w.way.set(-sin, 0, -cos);
    for (const [i, r] of [0.72, 1.06].entries())
      (w.palms[i] as T.Vector3).set(hinge.x - cos * r + sin * 0.05, 1.22, hinge.z + sin * r + cos * 0.05);
  }
  /** Where whoever pushes stands first. */
  get byDoor(): [number, number, number] {
    const a = Gate.BACK;
    const { x, z } = PLAN.short;
    return [x + 1.155 - Math.cos(a) * 0.92 + Math.sin(a) * 0.52, z + 0.36 + Math.sin(a) * 0.92 + Math.cos(a) * 0.52, Math.atan2(-Math.sin(a), -Math.cos(a))]; // biome-ignore format: in a line
  }
  /** So many crews come to work. No wind was given to any of them yet, so their lanterns are low. */
  comes(many: number) {
    this.#there = Math.min(CREWS.length, many);
    this.#shared = [0, 0, 0, 0];
    this.#wind.count(0);
  }
  /**
   * They share the wind. One after the other each gets its parts of the wind: they turn to it, its lantern lights up
   * and it starts to dig. What nobody needs blows on past them, and where there isn't enough for all of them, all get tired.
   */
  async crews(many: number, feeds: number, each: number) {
    if (!this.#shared) this.comes(many);
    const all = feeds * each;
    const turned = this.#blows.fire === "near";
    const past = airWay(false, turned);
    const reach = Math.min(many, feeds);
    await this.#move(0.9, () => {});
    for (let n = 1; n <= reach; n++) {
      const ways = Array.from({ length: n }, (_, i) => ({ way: airWay(false, turned, i), parts: each }));
      this.#wind.set([...ways, { way: past, parts: all - n * each }]);
      this.#wind.count(n * each, each);
      this.song.rush(1.9, 1.7);
      // First the wind turns to them, and when it gets to their lantern it lights up.
      await this.#move(1.9, (k) => {
        (this.#shared as number[])[n - 1] = ease(Math.max(0, k * 2 - 1));
      });
    }
    if (many > feeds)
      await this.#move(1.2, (k) => {
        this.#shared = this.#shared?.map((v, i) => (i < reach ? mix(1, 0.22, ease(k)) : v)) ?? null;
      });
    await this.#move(1.9, () => {});
  }
  /** Down in the lift, past one layer after the other. */
  async ride() {
    const { lift } = PLAN;
    this.song.rush(6.4, 1.2);
    this.boards();
    const wall = this.#passing;
    const { all } = this.lights;
    wall.mesh.position.set(lift.air.x - 1.85, 1.6, lift.air.z);
    wall.went.value = 0;
    const DROP = 34;
    /** It gets going, runs, and comes to rest. */
    const went = (k: number) => {
      const a = 0.24;
      const v = 1 / (1 - a);
      return k < a ? (v * k * k) / (2 * a) : k > 1 - a ? 1 - (v * (1 - k) ** 2) / (2 * a) : v * (k - a / 2);
    };
    // One floor sinks away into the dark, layers go by in the light of the lamps, and the other comes out of the dark.
    const [dark, light] = [0.13, 0.9];
    let down = false;
    await this.#move(8.2, (k) => {
      wall.went.value = went(k) * DROP;
      const passes = k > dark && k < light;
      if (!down && k >= light) {
        down = true;
        this.#enter("song");
        this.#opens("song", true);
        this.put?.(lift.song.x + 0.25, lift.song.z, Math.PI / 2, views.liftSong);
        this.#settle(99);
      }
      wall.mesh.visible = passes;
      const hall = this.#all[down ? "song" : "air"];
      hall.visible = !passes;
      hall.position.y = down ? -(1 - went(k)) * DROP : went(k) * DROP;
      const shows =
        k < dark
          ? 1 - k / dark
          : passes
            ? Math.min(1, (k - dark) / 0.07, (light - k) / 0.05)
            : (k - light) / (1 - light);
      const lit = ease(Math.max(0, Math.min(1, shows)));
      all.value = 0.04 + 0.96 * lit;
      wall.lit.value = lit;
      this.#wind.group.visible = false;
      this.#cage.group.visible = down;
      this.#depth = Math.round(mix(DEEP.from, DEEP.to, went(k)) / 5) * 5;
    });
    if (!down) this.#enter("song");
    all.value = 1;
    this.#all.song.position.y = 0;
    this.#all.song.visible = true;
    this.#cage.group.visible = true;
    wall.mesh.visible = false;
    await this.#move(1.1, () => {});
    this.#depth = null;
  }
  /** The cage comes into the hand, and she sings. */
  async take(notes: number) {
    await this.#move(0.3, () => {});
    await this.#up();
    await this.sings(notes, 1);
  }
  /** Only into the hand. */
  async lifts() {
    if (this.#cageAt === "table") await this.#up();
  }
  async #up() {
    const from = this.#cage.group.position.clone();
    const to = new T.Vector3();
    const way = this.#cage.group.quaternion.clone();
    this.#cageAt = "hand";
    await this.#move(0.95, (k) => {
      const e = ease(k);
      this.#work.carry = Math.min(1, k * 2.2);
      this.#work.lift = e;
      // First the hand goes to the cage, and then both go up.
      this.#hang(to);
      this.#cage.group.position.lerpVectors(from, to, e);
      this.#cage.group.quaternion.copy(way);
      this.#hung = k >= 1;
    });
    this.#hung = true;
  }
  /** So many notes, one after the other, each of them also seen. */
  async sings(notes: number, much: number) {
    this.#notes.begin(notes);
    for (let i = 0; i < notes; i++) {
      this.bird.sing();
      this.song.note(much);
      this.#notes.add(i);
      await this.#move(much > 0.7 ? 0.4 : 0.62, () => {});
    }
    await this.#move(0.9, () => {});
  }
  /** Before a tunnel: the cage is held up to it, and one listens. */
  async listen(notes: number, air: "good" | "some" | "gas") {
    const was = this.#work.lift;
    await this.#move(0.6, (k) => {
      this.#work.lift = mix(was, 1, ease(k));
    });
    await this.sings(notes, { good: 1, some: 0.62, gas: 0.32 }[air]);
    if (air === "gas") {
      // What happens to her goes on by itself from here, and one may act at any moment.
      this.bird.tired = true;
      await this.#move(1.9, () => {});
    }
  }
  async seeds() {
    await this.#move(0.5, () => {});
    this.bird.refuses();
    await this.#move(1.5, () => {});
  }
  async sing() {
    for (let i = 0; i < 3; i++) {
      this.song.hum();
      await this.#move(0.5, () => {});
    }
    // She wants to answer, and has no breath for it.
    this.bird.tries();
    await this.#move(1.3, () => {});
  }
  /** Back in good air the bottle is opened, and she comes to herself. */
  async away(notes: number) {
    this.#work.lift = 1;
    await this.#move(0.7, () => {});
    this.song.rush(2.6, 0.5);
    // The round door closes, so that what comes out of the bottle stays with her.
    await this.#move(1.6, (k) => {
      this.#gap = 1 - ease(Math.min(1, k * 2.4));
      this.#valve = ease(k) * 4.4;
      this.#oxygen = ease(k);
    });
    this.bird.tired = false;
    // She has had her breath. The door opens again, so that nothing is before her when she gets up and sings.
    await this.#move(0.55, (k) => {
      this.#gap = ease(k);
    });
    await this.#move(BACK - 0.4, () => {});
    this.#oxygen = 0;
    this.bird.hop();
    await this.sings(notes, 1);
  }
  /** One looks at how she breathes. */
  async breath() {
    this.#work.lift = 1;
    await this.#move(3.2, () => {});
  }
  /** Doors close, and the wind goes where it still can. */
  async wash(shut: readonly number[], into: readonly number[], clean: boolean, notes: number) {
    const was = this.#doors.map((d) => d.open);
    void this.#move(0.5, (k) => {
      this.#gas.much.value = Math.max(this.#gas.much.value, k);
    });
    await this.#move(1.5, (k) => {
      this.#doors.forEach((d, i) => {
        d.open = mix(was[i] as number, shut.includes(i) ? 0 : 1, ease(k));
      });
    });
    this.#into(into, true);
    this.song.rush(3.4, clean ? 1.2 : 0.6);
    await this.#move(3.4, (k) => {
      this.#gas.gone.value = clean ? k : shut.includes(this.#hides) ? 0 : 0.16 * Math.sin(Math.PI * k);
    });
    if (!clean) return;
    this.look?.(views[fronts[this.#hides] ?? "third"]);
    await this.#move(1.6, () => {});
    await this.listen(notes, "good");
    this.bird.hop();
  }

  // ---- Every moment

  #move(long: number, each: (k: number) => void) {
    return this.#moves.add(long, each);
  }
  #blow(b: Blows, soon: boolean) {
    this.#blows = b;
    const turned = b.fire === "near";
    this.#wind.set(
      [
        { way: airWay(true, turned), parts: b.short },
        { way: airWay(false, turned), parts: b.crews },
      ],
      soon,
      b.big ? 1.5 : 1,
    );
    this.#shared = null;
    const d = turned ? -1 : 1;
    this.#dust.air.blow(b.fire ? 0.55 * d : 0, 0, b.fire ? -0.65 * d : 0);
  }
  #into(tunnels: readonly number[], soon: boolean) {
    const each = tunnels.length ? 12 / tunnels.length : 0;
    this.#wind.set(
      tunnels.map((t) => ({ way: songWay(t), parts: each })),
      soon,
    );
    this.#dust.song.blow(tunnels.length ? 0.4 : 0, 0, tunnels.length ? -0.6 : 0);
  }
  #hold(at: "table" | "hand") {
    this.#cageAt = at;
    const hand = at === "hand";
    this.#work.carry = hand ? 1 : 0;
    this.#work.lift = 0;
    this.#hung = hand;
    if (hand) return;
    const { x, z, high } = PLAN.table;
    this.#cage.group.position.set(x, high + 0.02, z + 0.08);
    this.#cage.group.rotation.set(0, 0.14, 0);
  }
  /** Where the cage is when it hangs from the hand. */
  #hang(out: T.Vector3) {
    return out.copy(this.#work.grip).setY(this.#work.grip.y - HANDLE * BIG);
  }
  /** Everything that shines goes to where it belongs now. */
  #settle(dt: number) {
    const k = 1 - Math.exp(-dt * 1.9);
    const b = this.#blows;
    const is = this.lights.is;
    const air = this.#hall === "air";
    // Lamps need the same air as people: where it stands they are low, and where the wind comes they are bright.
    const reaches = b.crews / ((b.short + b.crews) / (b.big ? 2 : 1) || 1);
    const fed = Math.min(1, reaches) ** 0.8;
    // Never so bright that the rock behind them loses its lines.
    const lamp = (much: number) => (this.#shared ? 0.13 + 0.8 * much : b.fire ? 0.38 + 0.55 * much : 0.28);
    // The wind is seen until a moment after the lantern burns, and then it is only a breath.
    const gave = this.#wind.fed.value;
    gave.lerp(v4.fromArray(this.#shared ?? [0, 0, 0, 0]), this.#shared ? 1 - Math.exp(-dt * 1.1) : 1);
    let crews = 0;
    for (const [i, own] of this.lights.crews.entries()) {
      const there = i < this.#there;
      const much = there ? (this.#shared?.[i] ?? fed) : 0;
      own.value += ((there ? lamp(much) : 0) - own.value) * k;
      crews += own.value / this.#there;
      const c = this.#crew[i];
      if (c) c.weary.value += (Math.max(0, 1 - much * 1.35) - c.weary.value) * k;
      this.#lanterns.set(i, own.value);
    }
    const want: Partial<Record<Kind, number>> = {
      crew: crews,
      fire: b.fire === "far" ? (b.big ? 1.55 : 1) : 0,
      other: b.fire === "near" ? 1 : 0,
      lamps: 1,
      cold: air ? (b.fire === "near" ? 0.5 : 1) : 1,
      right: this.#gas.much.value > 0.5 && this.#gas.gone.value < 0.5 ? 0.45 : 1,
      left: 1,
      middle: 1,
      ...this.#levels,
    };
    for (const [kind, v] of Object.entries(want) as [Kind, number][]) is[kind] += (v - is[kind]) * k;
    const hearth = (h: Hearth, v: number) => {
      h.much = Math.abs(h.much - v) < 0.004 ? v : h.much + (v - h.much) * k;
    };
    hearth(this.#hearths.far, this.#levels.fire ?? want.fire ?? 0);
    hearth(this.#hearths.near, this.#levels.other ?? want.other ?? 0);
    if (this.#moves.idle) this.#levels = {};
    this.lights.open.value = this.#gate.open;
    this.#shaft.much = is.cold * 0.95;
    this.#hatch.much = 0.8;
  }
  step(
    dt: number,
    eye: T.Vector3,
    camera: T.PerspectiveCamera,
    [, h, pixels]: readonly [number, number, number],
  ) {
    const { calm } = this.#o;
    // It was only just turned, and what is asked about the picture has to know that.
    camera.updateMatrixWorld();
    this.lights.step(dt, calm);
    this.#moves.step(dt, calm);
    this.#settle(dt);
    const high = h * pixels;
    const hall = this.#hall;
    const glows = this.#glows[hall];
    this.#kinds[hall].forEach((kind, i) => {
      glows.set(i, this.lights.is[kind]);
    });
    glows.step(high);
    this.#lanterns.step(high);
    this.#halls[hall].seen(camera);
    this.#dust[hall].step(calm ? 0 : dt, high);
    this.#hearths.near.step(high);
    this.#hearths.far.step(high);
    this.#wind.high.value = high;
    if (!this.#passing.mesh.visible) this.#wind.step(dt, calm);
    const at = this.where?.();
    if (at) this.#me.step(this.lights, at, eye);
    const me = this.#me.is;
    // Whoever isn't in the picture isn't drawn either.
    if (me && at) {
      sight.setFromProjectionMatrix(
        space.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse),
      );
      me.visible =
        sight.intersectsSphere(round.set(v1.set(at.x, 1, at.z), 1.5)) &&
        // Nor whoever the camera passes right by: one would see only hair.
        eye.distanceTo(v1.setY(Math.min(Math.max(eye.y, 0), 1.5))) > 1.5;
    }
    const words: Word[] = [];
    this.#dig.group.visible = hall === "air";
    if (hall === "air") {
      this.#gate.light(this.lights);
      this.#feather.light(this.lights);
      this.#digs(dt, camera, h);
    } else {
      for (const d of this.#doors) d.light(this.lights);
      this.#carries(dt, eye, camera);
    }
    this.#tells(words, camera);
    this.#words.step(words, camera, h);
    this.rings.write(camera, h);
    this.every?.();
  }
  /** The cage swings a little in the hand, and hangs straight down again. */
  #carries(dt: number, eye: T.Vector3, camera: T.PerspectiveCamera) {
    const g = this.#cage.group;
    if (this.#cageAt === "hand" && this.#hung) {
      const to = this.#hang(v1);
      const speed = v2.copy(to).sub(this.#was);
      if (speed.length() > 1) speed.set(0, 0, 0);
      this.#swing.x += (-speed.x * 5 - this.#sway.x * 30 * dt - this.#swing.x * 2.6 * dt) * 1;
      this.#swing.y += (-speed.z * 5 - this.#sway.y * 30 * dt - this.#swing.y * 2.6 * dt) * 1;
      this.#sway.addScaledVector(this.#swing, dt);
      this.#sway.clampLength(0, 0.3);
      this.#was.copy(to);
      g.position.copy(to);
      // She sits with her face to whoever looks, a little to the side.
      const turn = Math.atan2(eye.x - g.position.x, eye.z - g.position.z) - 0.42;
      const off = Math.atan2(Math.sin(turn - g.rotation.y), Math.cos(turn - g.rotation.y));
      g.rotation.set(-this.#sway.y * 0.5, g.rotation.y + off * (1 - Math.exp(-dt * 3.5)), this.#sway.x * 0.5);
      // It hangs from the hand, so what swings is its foot.
      g.position.x += Math.sin(this.#sway.x * 0.5) * HANDLE * BIG;
      g.position.z += Math.sin(this.#sway.y * 0.5) * HANDLE * BIG;
    }
    this.#cage.part("valve").rotation.x = this.#valve;
    this.#cage.part("gate").rotation.y = -2.25 * this.#gap;
    this.#cage.light(this.lights);
    this.#bars.light(this.lights);
    this.bird.sees = eye;
    this.bird.step(dt, this.lights);
    const from = this.bird.beak(v1);
    const far = eye.distanceTo(from);
    const large = Math.min(2.4, (far / 2.6) * (camera.aspect < 1 ? 1 : 1.1));
    this.#notes.step(dt, from, large);
    this.#faint.step(dt, from, large);
  }
  /** Those who dig: with fresh air they swing their picks, and without it they have no strength. */
  #digs(dt: number, camera: T.PerspectiveCamera, high: number) {
    this.#casts.clear();
    this.#dig.light(this.lights);
    for (const [i, c] of this.#crew.entries()) {
      const weary = c.weary.value;
      this.#wind.who.value[i]?.set(c.x, c.who.group.visible ? c.y + 1.6 : 0, c.z);
      c.time += dt * (1.15 - 0.75 * weary);
      const wants = weary < 0.62;
      if (wants && !(c.strike instanceof Strike)) c.who.over((o) => (c.strike = new Strike(o, c.blow, 1.4))); // biome-ignore format: in a line
      if (!wants && !(c.strike instanceof Weary)) c.who.over((o) => (c.strike = new Weary(o, c.weary))); // biome-ignore format: in a line
      // Fresh air gets here, and whoever rested is glad.
      const well = weary < 0.5;
      if (well && !c.well) c.who.glad();
      c.well = well;
      const t = (c.time % 2.1) / 2.1;
      const b = c.blow;
      b.there += ((wants ? 1 : 0) - b.there) * (1 - Math.exp(-dt * 5));
      b.swing = b.there;
      // Up slowly, and down fast.
      const was = b.up;
      b.up = t < 0.55 ? ease(t / 0.55) : t < 0.66 ? 1 : t < 0.78 ? 1 - ((t - 0.66) / 0.12) ** 2 : 0;
      b.at.copy(c.strikes);
      if (was > 0 && b.up === 0 && b.there > 0.6) c.chips.burst();
      c.who.move(
        dt,
        { x: c.x, y: c.y + 0.02, z: c.z, facing: c.turn, speed: 0, turn: 0 },
        { upright: false },
      );
      c.who.spare(camera, high);
      // They are seen from their own chamber. From the hall one sees only their lamps.
      const from = camera.position;
      const near = i < this.#there && Math.hypot(from.x - c.x, from.z - c.z) < (from.z < -5.5 ? SEES : 0);
      c.who.group.visible = near;
      c.lit.step(this.lights, c, camera.position);
      const p = c.pick.group;
      p.visible = near;
      c.chips.step(dt, high, near);
      if (c.strike instanceof Strike) {
        p.position.copy(c.strike.head);
        p.quaternion.copy(c.strike.turn);
      } else {
        // It leans on the wall beside him.
        p.position.set(c.x - 0.55, c.y + 0.98, c.z - 0.45);
        p.rotation.set(0.15, 0.5, Math.PI / 2 - 0.16);
      }
      c.pick.light(this.lights);
      // Only on the floor: nobody throws a shadow on the boards from there.
      if (!near || c.y) continue;
      this.#casts.body(c.who.group);
      if (c.strike instanceof Strike) {
        const end = v1.set(-0.8, 0, 0).applyQuaternion(p.quaternion).add(p.position);
        this.#casts.limb(p.position, end, 0.03);
        const [a, z] = [v2.set(0, 0, 0.3), v3.set(0, 0, -0.3)].map((v) =>
          v.applyQuaternion(p.quaternion).add(p.position),
        );
        if (a && z) this.#casts.limb(a, z, 0.035);
      }
    }
  }
  /** What is written in the world: how deep one is, what the air is made of, and how the wind is shared. */
  #tells(words: Word[], camera: T.PerspectiveCamera) {
    const tall = camera.aspect < 1;
    const say = (text: string, at: [number, number, number], more: Partial<Word> = {}) =>
      words.push({ key: "mine", text, at: new T.Vector3(...at), size: tall ? 17 : 20, ...more });
    const { lift, near, far, tunnels } = PLAN;
    if (this.#depth !== null) {
      const at = lift[this.#hall];
      const x = at.x + (this.#hall === "air" ? -0.9 : 0.9);
      // In a wide picture the words are over the lift, so it stands beside it.
      say(`${this.#depth} מטר`, [x, tall ? 2.42 : 1.9, at.z + (tall ? 0 : 2.05)], {
        gold: true,
        size: tall ? 27 : 30,
      });
    }
    const idea = this.#idea;
    if (idea === "warm" || idea === "flame") {
      const f = this.#blows.fire === "near" ? near : far;
      say("חם וקל", [f.x + (f === near ? 0.9 : 0), 2.5, f.z + 0.4], { colour: "#ffb070", lies: undefined });
      const c = f === near ? far : near;
      say("קר וכבד", [c.x + (c === near ? 0.9 : 0), 2.5, c.z + 0.4], { colour: "#a9d4ff" });
    }
    if (idea === "oxygen") say("O₂", [near.x, 3.0, near.z + 0.5], { colour: "#a9d4ff", size: 26 });
    if (idea === "easy") {
      say("קצרה", [PLAN.short.x, 3.55, PLAN.short.z + 0.5]);
      say("ארוכה", [PLAN.long.x, 3.55, PLAN.long.z + 0.5]);
    }
    if (idea === "gas" || (this.#gas.much.value > 0.6 && this.#gas.gone.value < 0.35)) {
      const t = tunnels[this.#hides] ?? tunnels[2];
      if (this.#hall === "song")
        say("CO", [t.x + (this.#hides ? 0.1 : 0.3), 1.75, t.z + 0.4], { colour: "#d9b8ff", size: 25 });
    }
    if (this.#oxygen > 0.3) {
      const p = this.#cage.group.position;
      say("O₂", [p.x + 0.34, p.y + 0.78, p.z], { colour: "#a9d4ff", size: 22, show: this.#oxygen });
    }
  }
  dispose() {
    this.#gone = true;
    void this.#stones?.then((it) => it?.dispose());
    this.#bin.abort();
    this.#moves.halt();
    for (const c of this.#crew) {
      c.who.dispose();
      c.pick.dispose();
      c.chips.dispose();
    }
    for (const x of [
      ...Object.values(this.#halls),
      ...Object.values(this.#glows),
      ...Object.values(this.#dust),
      ...Object.values(this.#hearths),
      ...this.#doors,
      ...[this.#gate, this.#feather, this.#dig, this.#cage, this.#bars, this.#shaft, this.#hatch, this.#wind],
      ...[this.bird, this.#notes, this.#faint, this.#lanterns, this.#gas, this.#passing, this.#words],
    ])
      x.dispose();
  }
}
const [v1, v2, v3] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
const v4 = new T.Vector4();
const [sight, space, round] = [new T.Frustum(), new T.Matrix4(), new T.Sphere()];
