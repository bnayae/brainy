import { Arrive, type Showing } from "@brainy/game-sdk";
import {
  CircleGeometry,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  Quaternion,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { ahead, bring, build, type Files } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { cast } from "../characters/cast";
import { type Host, summonHost } from "../characters/host";
import { learn } from "../characters/learn";
import type { Doer, Doing } from "../characters/strike";
import { Warm } from "../characters/warm";
import { type Ask, Moves } from "../moves";
import { RUNS } from "../moves/leap";
import { pacer } from "../pace";
import { Circles, RADIUS } from "../street/circles";
import { type Fine, fineOf } from "../street/fine";
import { bytes, unpack } from "../street/load";
import { Meter } from "../street/meter";
import { Pictures } from "../street/place/place";
import { type Level, savedLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { gapsOf, type Lead, movedBy, painted, type Ready, readyWays, viewOf, Ways } from "../ways";
import { FAR, type Tool } from "../ways/way";
import type { Body } from "./body";
import type { Falls } from "./breaking";
import { type Crossing, Crossings, farFrom, Glance, INTO, seenFrom, towards, wayInto } from "./crossings";
import { enlarge, type GateSpot, makeRoom, type PlaceData, readPlace } from "./data";
import { lyingMap } from "./finished";
import { BEFORE, crossingsOf, Gates, lights } from "./gates";
import type { Dial, Globe, GlobeSays, GlobeSign } from "./globe";
import { Glow } from "./glow";
import type { Hinted } from "./hints";
import type { Made, Task, Told } from "./lab/data";
import type { Live, Rings, Shot, Spot, Stage, View } from "./live";
import { Lying } from "./lying";
import { Names, QUIET } from "./names";
import { type Offer, Picks } from "./picks";
import { filesOf, type Greets, homeOf, placeById, type TownPlace, views } from "./places";
import type { Held, Learned, MakePlay, Play, PlayGoal, PlayOptions, Takes } from "./plays/play";
import { PlaceScene } from "./scene";
import { outline, pointedAt, rayOf, type Sign, signsOf, type Body as Thing, touched } from "./signs";
import { BODY, clear, type Eye, eyeAt, follow, height, hides, stand, steer } from "./walk";
import { OnFoot, type Trip, wayTo } from "./way";
import type { Came, WordStreet } from "./words";
import type { Press } from "./words/press";
import type { Times } from "./words/times";

/** The circles on the ground of a place. */
const PAINT = { inked: false, line: "#fff3d6", fill: ["#8a4a1c"], wear: 0.4 };
const LIGHT = "#ff9a3c";
const PICK = "pick-";
/**
 * How far a finger turns the camera of a play to each side, and in a place of its own, which is painted only so far to
 * the sides, and how far up and down. It stays so for a while, in seconds.
 */
const GLANCE = { yaw: 1.15, place: 0.52, up: -0.3, down: 0.3, stays: 1.2 } as const;
const WALK = 1.7;
const RUN = 5.4;
/** With the button for running held. The stick alone runs as it always did. */
const SPRINT = 7;
/** So long it is held without the stick until one runs ahead, in seconds: a swipe is over by then. */
const AHEAD = 0.3;
/** How long one walks on at the end of a place until the map opens, in seconds. */
const OUT = 0.55;
/** How long one pushes against a gate until one goes in, in seconds. Running past it doesn't count. */
const PUSHED = 0.18;
/** Nearer than this one doesn't set off to something that a finger touched, in metres. */
const THERE = 1.1;
/** From how far a gate that one runs towards is fetched ahead, in metres, and how often that is looked at, in seconds. */
const NEAR = 13;
const LOOKS = 0.5;
/** How much further back the camera goes over what one reads on the ground, in metres, and how much further down it looks. */
const RISES = { back: 1.6, tilt: 0.3 };

export interface TownOptions {
  place: TownPlace;
  /** The place one comes from: one steps out of the gate that leads there. */
  from?: string;
  /** Where the one gate of a game's own place leads, when it isn't where it stands in the world: back to where one came from. */
  home?: string;
  /** Another subject has sent somebody here to learn one thing. They begin right there, and the button leads back. */
  visit?: PlayOptions["visit"];
  /** Who walks: an id from characters/list.ts. */
  character?: string | null;
  /** Less motion: water, wind and light stand still. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** What the button at a crossing does now, or null when nobody is at one. */
  onDoor?(door: Door | null): void;
  /** The player went into a gate. `seen`: the picture shows the new place already, and stays until that is ready. */
  onThrough?(to: string, seen?: boolean): void;
  /** The player runs to a place by itself, because its sign was pressed. Null when that is over. */
  onTrip?(to: string | null): void;
  /** The player walks on where the place ends, out of it. */
  onOut?(): void;
  /** Where no gate leads yet, because it isn't ready for players. */
  shut?: readonly string[];
  /** A gate that is closed for now, because the place behind it isn't on this device yet. */
  closed?(to: string): boolean;
  /** Whether what grows here may wake now (hints/). Without it, whenever somebody is near. */
  grows?(): boolean;
  /** The player came to a closed gate, or left it. */
  onClosed?(to: string | null): void;
  /** What a game behind a gate is made of. The places are known here. */
  files?(to: string): Promise<Files>;
  /** A finger touched something that has a word to say, or it has been said: then null. */
  onSaid?(told: Told | null): void;
  /** Someone is at the globe: what it says, and what the button does. Null when one has left it. */
  onGlobe?(says: GlobeSays | null): void;
  /** What a touch on the button for running does here that isn't a jump: up a wall, or off it. */
  onCan?(what: Moves["can"]): void;
  /** What is before somebody who climbs, and can be chosen there. Null when they don't. */
  onClimb?(at: { symbol: string; name: string } | null): void;
  /** Someone is where one joins atoms or molecules: what is asked there. Null when one has left it. */
  onTask?(task: Task | null): void;
  /** Where the ring around the globe is, in every picture. It is always the same object. */
  onDial?(dial: Dial): void;
  /** A finger comes to the globe while another one may be on its ring: gives that one away, so that the two zoom together. */
  onSecond?(): { id: number; x: number; y: number } | null;
  /** The phone took the 3D away. */
  onLost?(): void;
  /** What moves here, or comes and goes, for a place that belongs to a game. */
  live?(stage: Stage): Live | Promise<Live>;
  /** What is learned in this street by walking in it, and what it remembers. Its code comes together with the place. */
  play?(): Promise<{ make: MakePlay; takes?: Takes; memory: PlayOptions["memory"] } | null>;
  /** Circles where one can do something. */
  spots?: readonly Spot[];
  /** The player came to one of them, or left it. */
  onSpot?(id: string | null): void;
  /** The player came to one of the circles of an offer, or left it: then -1. */
  onPick?(i: number): void;
  /** The player walked away from them. */
  onAway?(): void;
  /** On which side the circle is that the place leads to, while it isn't in the picture. Null: it is, or nothing calls. */
  onAside?(side: "left" | "right" | null): void;
  /** Where one learns here isn't in the picture, so a sign leads there. Null: one sees it, or is at it. */
  onGuide?(guide: Guide | null): void;
}
/** So near to a door it is the door that one is at. */
const AT_DOOR = 2.6;
/** From further than this it is only a dot in the picture, in metres. */
const SIGHT = 34;
/** So often it is looked at again what one sees of where one learns, in seconds. */
const SEEKS = 0.1;
/** The sign that leads to where one learns. `calls`: it asks for a look now, because nobody has gone there yet. */
export interface Guide extends Pick<PlayGoal, "id" | "name" | "drawing"> {
  side: "left" | "right";
  calls: boolean;
}
/** The button at what leads to another place, such as a gate. It is the same for all of them. */
export interface Door {
  to: string;
  /** It has to be opened first, with this. */
  tool?: Tool;
  /** There are others close by, and an arrow goes from one to the next. */
  more: boolean;
}
/** Where a way ends that somebody goes by themselves, and what happens there. */
interface End {
  x: number;
  z: number;
  near: number;
  arrives?(): void;
}
/** What shows where one can go on: its middle, and how far it reaches from there to each side and down to its words. */
export interface Onward {
  to: string;
  at: Vector3;
  wide: number;
  low: number;
}
/** From how near one reads the words at the gate behind whoever came by a hint, in metres. */
const BACK = 11;
type Point3 = readonly [x: number, y: number, z: number];
const shines = new Vector3();
const size = new Vector2();
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const point = new Vector3();
/** From how near a circle is seen, in metres. */
const WAKES = 10;
/** The shadow of the ground is painted, so the one that a character brings isn't drawn. */
const unmarked = (who: Player) =>
  who.group.traverse((o) => {
    if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.stencilWrite)
      o.visible = false;
  });
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/**
 * A place of the world that one walks in freely: the camera goes behind the player, and gates lead to other places.
 * It knows nothing about games. The street of a game, where the camera waits at a question, is street/engine.ts.
 */
export class Town {
  readonly meter = new Meter();
  #o: TownOptions;
  #canvas: HTMLCanvasElement;
  #gl: WebGLRenderer;
  #camera = new PerspectiveCamera(50, 1, 0.25, 900);
  #bin = new AbortController();
  #pictures = new Pictures(this.#bin.signal);
  readonly #warm = new Warm();
  #place!: PlaceScene;
  #data!: PlaceData;
  #gates!: Gates;
  /** The gates that are something else than a ring. */
  #ways!: Ways;
  /** All that leads to another place, whatever it is: what somebody is at, its light, and how one looks at it. */
  #crossings = new Crossings([]);
  #glow: Glow | null = null;
  readonly #regard = new Glance();
  /** Where one came into the street, until they walk from there: what is beside it is no news, and one looks ahead. */
  #landed: [number, number] | null = null;
  #walked = false;
  #things: Thing[] = [];
  /** What the button was last told. */
  #door = "";
  /** How much of the street that someone waits for is here. */
  #shares = new Map<string, number>();
  /** How much of what comes with the app's parts is here, from 0 to 1. */
  #share = 0;
  #asked = "";
  #lead: Lead | null = null;
  /** What this place is painted with. */
  #held: Texture[] = [];
  /** One is in the next street already, and this place isn't drawn any more. */
  #left = false;
  #globe: Globe | null = null;
  /** What only the street of words has. */
  #words: WordStreet | null = null;
  /** What only the street of the body has. */
  #body: Body | null = null;
  #lying?: Lying;
  #falls: Falls[] = [];
  #who!: Player;
  #shadow = new Mesh(
    new CircleGeometry(0.46, 32).rotateX(-Math.PI / 2),
    new ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      vertexShader:
        "varying vec2 q;void main(){q=position.xz/.46;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){gl_FragColor=vec4(.03,.03,.09,.55*smoothstep(1.,.2,length(q)));}",
    }),
  );
  #level: Level = savedLevel();
  /** How many real pixels this device gets, and can keep up with. */
  readonly #fine: Fine;
  get #pixels(): number {
    return this.#fine.pixels;
  }
  #at = new Vector3();
  /** Who lives here, and his place on the ground, which nobody walks through. */
  #host: { is: Host; shadow: Mesh; post: [number, number, number] } | null = null;
  /** Which way the player goes, and which way the camera looks from. */
  #turn = Math.PI;
  #yaw = 0;
  /** How far down the camera looks when nobody turns it. */
  #rest = 0.02;
  #pitch = 0.02;
  #speed = 0;
  #eye: Eye = { back: FAR.tall, aside: 0, goal: 0 };
  #stick = { x: 0, y: 0 };
  #pushed = 0;
  /** For how long one walks on where the place ends. */
  #out = 0;
  #gone = false;
  #signs: Sign[] = [];
  /** Where the player goes by itself, and the sign it still sends its power to before that. */
  #trip: Trip | null = null;
  /** The player walked by itself since this picture came. */
  #strolls = false;
  /** Where that way ends, when it doesn't lead into a ring. */
  #ends: End | null = null;
  /** What was touched and says its words now. */
  #told: Told | null = null;
  #calls: Sign | null = null;
  /** For how long nobody has turned the camera. */
  #looked = 9;
  #ahead = 0;
  /** What grows here and shows where one can go on, and the way back to the one that one came from. */
  #hinted: Hinted | null = null;
  #home: Onward | null = null;
  #live: Live | null = null;
  #play: Play | null = null;
  #circles: Rings | null = null;
  #names: Names | null = null;
  #spot = -1;
  /** The circle that one just got up from, and still may go back to. */
  #back = -1;
  /** What the camera looks at instead of the player, and how far it is on its way there, from 0 to 1. */
  #view: View | null = null;
  /** The camera looks at something where there is nothing to choose. */
  get #looks(): boolean {
    return !!this.#view && !this.#view.circles;
  }
  #seen: Shot | null = null;
  #there = 0;
  /** What was asked for ahead, so that it isn't asked for again at every step. */
  #next = "";
  #picture!: (url: string, onBytes?: (n: number) => void) => Promise<Texture>;
  #shown = new Set<string>();
  /** Where the closed gate leads that the player stands at. */
  #waitsAt: string | undefined;
  /** What the player does with its whole body for now. */
  #rests = false;
  #raf = 0;
  #last = 0;
  #dead = false;
  #resize: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, options: TownOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#gl = new WebGLRenderer({
      canvas,
      antialias: true,
      stencil: true,
      powerPreference: "high-performance",
    });
    this.#fine = fineOf(canvas, this.#gl.getContext(), {
      level: this.#level,
      adapt: options.adapt,
      // The wet ground shows the whole street once more. In every second picture it may be the one from before, and there are fewer strokes.
      spare: () => {
        const more = !this.#place.sparing;
        this.#place.sparing = true;
        this.#place.plain.value = 1;
        return more;
      },
    });
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }

  /** Nothing else comes from the network while it is built (ahead.ts). */
  async load() {
    const built = build();
    try {
      await this.#load();
    } finally {
      built();
    }
  }
  async #load() {
    const { place, calm, from } = this.#o;
    const { signal } = this.#bin;
    const { id } = characterById(this.#o.character);
    const all = place.size + 520_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const small = this.#level < 2;
    this.#picture = async (url, onBytes) => {
      const t = await this.#pictures.get(url, 4096, onBytes, NoColorSpace);
      t.anisotropy = 8;
      return t;
    };
    const { file, pictures } = place;
    const ways = readyWays(place.id, this.#o.shut);
    const [
      { place: data, parts },
      who,
      lab,
      breaks,
      words,
      times,
      press,
      body,
      lies,
      tex,
      paints,
      play,
      moves,
    ] = await Promise.all([
      readPlace(file, count, signal, this.#o.shut, movedBy(ways)),
      this.#summon(id, count),
      place.lab && import("./lab"),
      place.breaks && import("./breaking"),
      place.words && import("./words"),
      place.words && import("./words/times"),
      place.words && import("./words/press"),
      place.body ? this.#bodily(place.body, count) : undefined,
      place.lying && !this.#o.shut?.includes(place.lying.to)
        ? this.#picture(lyingMap(place.lying), count)
        : undefined,
      Promise.all(
        Object.entries(pictures).map(async ([k, url]) => [k, await this.#picture(url, count)] as const),
      ).then((list) => Object.fromEntries(list) as Record<string, Texture>),
      painted(ways, this.#pictures, count),
      place.first ? undefined : this.#learned(),
      place.chalk && import("./math"),
    ]);
    if (this.#dead) return who.dispose();
    makeRoom(data, place.aside);
    if (this.#o.home && data.gates[0]) data.gates[0].to = this.#o.home;
    for (const g of place.gates ?? [])
      if (!this.#o.shut?.includes(g.to)) data.gates.push({ ...g, stops: { boxes: [], solids: [] } });
    // What runs over its own edge again and again, such as paving.
    for (const k of ["paving", "bricks", "tower", "ring"]) {
      const t = tex[k];
      if (!t) continue;
      t.wrapS = RepeatWrapping;
      if (k !== "ring") t.wrapT = RepeatWrapping;
    }
    this.#held = Object.values(tex);
    for (const part of parts) {
      const takes = play?.takes?.[part.name];
      if (takes) part.spots = part.spots.filter((at) => !takes(at));
    }
    if (place.larger) enlarge(data, parts, place.larger);
    this.#data = data;
    const falls = breaks?.fallsOf(parts) ?? [];
    const stands = parts.filter((p) => !falls.includes(p));
    this.#place = new PlaceScene(
      data,
      stands,
      tex,
      small,
      ways.length > 0,
      lab?.Lab,
      {
        onTask: (task) => {
          if (task) this.hush();
          this.#o.onTask?.(task);
        },
        onSound: (name) => this.#o.sound.play(name),
        over: (make) => this.over(make),
        compile: (o) => this.#gl.compileAsync(o, this.#camera, this.#place.lab?.over),
      },
      false,
      gapsOf(ways),
    );
    this.#ways = new Ways({
      scene: this.#place,
      ways,
      pictures: paints,
      calm,
      share: (to) => this.#shares.get(to) ?? 0,
      over: (make) => this.over(make),
    });
    this.#gates = new Gates(data, (to) => this.#ways.has(to));
    this.#moves.walls = this.#place.lab?.climbs ?? [];
    this.#moves.aims = ({ x, z, speed }, way) => this.#plays?.leaps?.([x, z], way, speed > RUNS) ?? null;
    this.#cross(ways);
    this.#signs = signsOf(parts, data.gates);
    this.#falls = falls.flatMap(
      (p) => breaks?.makeFalls(p, this.#place, tex[p.sheet], calm, (name) => this.#o.sound.play(name)) ?? [],
    );
    if (lies) this.#lying = new Lying(place, data.gates, this.#place, lies);
    this.#place.scene.add(this.#gates.group, this.#ways.group, this.#shadow);
    if (words && times && press)
      await this.#writes(words.WordStreet, { Times: times.Times, Press: press.Press }, data.walk, tex);
    if (body) {
      this.#body = new body.Body({ scene: this.#place, data, parts, tex, calm }, body.blob);
      this.#place.scene.add(this.#body.group);
      this.#place.glows.push(...this.#body.glows);
    }
    await this.#chosen(who);
    if (this.#dead) return who.dispose();
    this.#become(who);
    this.#place.glows.push(this.#gates.group);

    const live = this.#o.live ?? (moves || undefined)?.live;
    if (live) {
      const made = await live({
        scene: this.#place,
        data,
        parts,
        tex,
        calm,
        compile: (o) => this.#gl.compileAsync(o, this.#camera, this.#place.scene),
      });
      if (this.#dead) return made.dispose();
      this.#live = made;
      this.#place.glows.push(...(this.#live.glows ?? []));
    }
    const stage: Stage = { scene: this.#place, data, parts, tex, calm, bones: this.#body ?? undefined };
    if (play) this.#play = this.#playing(play, stage, small);
    const { spots } = this.#o;
    if (spots?.length) {
      this.#circles = this.#live?.rings ?? this.#rings(spots);
      this.#names = new Names(spots);
      this.#place.scene.add(this.#names.group);
      this.#place.glows.push(this.#names.group);
      this.#place.scene.add(this.#circles.group);
      this.#place.glows.push(this.#circles.group);
    }

    // Whoever pressed a hint in another street comes out of the ring too, and the way back is written at it.
    // Where a gate of its own leads there, that one is the way back.
    const own = data.gates.slice(1).some((g) => g.to === from);
    const home =
      !own && from && (this.#o.visit?.from === from || placeById(from)?.hint?.to === place.id)
        ? data.gates[0]
        : undefined;
    if (from && home)
      this.#home = {
        to: from,
        at: new Vector3(home.x + Math.sin(home.turn) * 0.9, 1, home.z + Math.cos(home.turn) * 0.9),
        wide: 0,
        low: 0.4,
      };
    const back = home ? 0 : data.gates.findIndex((g) => g.to === from);
    const [x, z, yaw] = data.start;
    const gate = data.gates[back];
    // Whoever was sent here to learn one thing stands right before it.
    const goal = this.#play?.goals.find(({ id }) => id === this.#o.visit?.goal);
    if (goal && this.#play) {
      [this.#at.x, this.#at.z] = stand(data.walk, ...goal.at);
      this.#yaw = goal.side ?? this.#play.side;
      this.#turn = this.#yaw + Math.PI;
    } else if (gate?.lies) {
      // One steps off it, and looks over it.
      [this.#at.x, this.#at.z] = this.#gates.spot(back, BEFORE + 0.9);
      this.#turn = gate.turn + Math.PI;
      this.#yaw = gate.turn;
    } else if (gate) {
      // Far enough for the camera to be out of it as well, if there is room.
      // What is part of a house has no room behind it.
      const free = [...this.#ways.out(gate.to), 4.7, 4.2, 3.6, BEFORE + 0.9].map((d) =>
        this.#gates.spot(back, d),
      );
      const [a, b] =
        free.find(([p, q]) => {
          const [u, v] = stand(data.walk, p, q);
          return Math.hypot(u - p, v - q) < 0.01;
        }) ?? (free[3] as [number, number]);
      this.#at.set(a, 0, b);
      this.#turn = gate.turn;
      this.#yaw = gate.turn + Math.PI;
    } else {
      // Out of the cloud one comes down beside the pool, and looks at it. And so at what else shows a way.
      const pool = from && from === place.cloud && this.#place.lab?.pool;
      const greets = from ? place.greets?.[from] : undefined;
      const stands = greets?.stands ?? (from && from === place.hint?.to ? place.hint.stands : undefined);
      if (greets) this.#pitch = greets.tilt;
      if (pool) [this.#at.x, this.#at.z] = stand(data.walk, pool[0], pool[2] + pool[3] + 1.6);
      else if (stands) [this.#at.x, this.#at.z] = stand(data.walk, stands[0], stands[1]);
      else this.#at.set(x, 0, z);
      this.#yaw = pool ? 0 : stands ? stands[2] - Math.PI : yaw;
      this.#turn = this.#yaw + Math.PI;
    }
    this.#at.y = height(data.walk, this.#at.x, this.#at.z);
    // Whoever comes out of a gate knows that it is there, and looks at the street.
    this.#crossings.step(this.#at.x, this.#at.z);
    this.#fit();
    this.#eye.back = (this.#o.place.back ?? FAR)[this.#camera.aspect < 1 ? "tall" : "wide"];
    // Every program of the graphics chip is built now, side by side, also of what is hidden: later each would stop the game.
    const scenes = [this.#place.scene, ...this.#ways.scenes];
    if (this.#place.lab) scenes.push(this.#place.lab.over);
    await Promise.all(scenes.map((s) => this.#gl.compileAsync(s, this.#camera)));
    if (this.#dead) return;
    if (this.#falls.length) {
      this.#place.ready(this.#gl, [this.#shadow, who.group]);
      for (const f of this.#falls) f.ready();
    }
    // The first picture takes the longest, so it is drawn before anyone is told that the place is there.
    this.#frame(0);
    if (calm) this.#place.time.value = 0;
    this.#raf = requestAnimationFrame(this.#tick);
    const canvas = this.#canvas;
    // Until now the picture of the place before may lie over this one, and a touch is meant for nothing here.
    canvas.addEventListener("pointerdown", this.#press);
    canvas.addEventListener("pointermove", this.#drag);
    canvas.addEventListener("pointerup", this.#release);
    canvas.addEventListener("pointercancel", this.#release);
    canvas.addEventListener("wheel", this.#wheel, { passive: false });
    // The tests walk by it, on every screen and however slow the machine is.
    Object.assign(canvas, {
      where: () => this.where,
      moves: () => {
        const { leap, climb } = this.#moves;
        const { high, phase, flip } = leap;
        return { high, phase: climb ? "climbs" : phase, flips: !!flip, speed: this.#speed };
      },
      picks: () => this.#picks?.at.map(([x, z]) => this.seen(point.set(x, 0, z))) ?? [],
      land: (lon: number, lat: number) => this.#globe?.page([lon, lat]),
    });
    this.#o.onProgress?.(1);
    // First one can walk. What is seen through the gates comes after that.
    setTimeout(() => this.#dead || this.#views(), 600);
    void this.#learn(this.#who);
    void this.#grows(stage);
    const greets = from ? place.greets?.[from] : undefined;
    if (greets && "text" in greets) this.#says(this.#place.lab?.greets(greets as Greets) ?? null);
    if (place.globe) void this.#earth(small);
    if (place.first) void this.#follows(stage, small);
    void this.#lives();
    void this.#waiting();
    // Someone else was chosen while this one was on the way.
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }

  /** Everything here that leads to another place, as it stands on the ground. */
  #cross(ways: readonly Ready[]) {
    const all = crossingsOf(this.#data.gates, this.#o.place.lying, ways);
    this.#crossings = new Crossings(all);
    this.#glow = new Glow(
      all,
      (to) => lights[to] ?? "#ffffff",
      (x, z) => height(this.#data.walk, x, z),
    );
    this.#place.scene.add(this.#glow.mesh);
    this.#place.glows.push(this.#glow.mesh);
    const high = (to: string) => {
      const way = ways.find((w) => w.to === to)?.kind;
      if (!way)
        return this.#data.gates.some((g) => g.to === to && g.lies) ? 0.05 : this.#data.hole.middle * 2;
      return Math.max(0.1, ...way.stops.map((s) => s[4]));
    };
    this.#things = all.map(({ to, x, z, turn, wide, deep }) => ({
      to,
      x,
      z,
      turn,
      wide,
      deep,
      high: high(to),
    }));
  }

  /** What shows where one can go on comes by itself, after one can walk. Without it the street is as it was. */
  async #grows(stage: Stage) {
    const { place, shut } = this.#o;
    const { hint } = place;
    if (!hint || shut?.includes(hint.to)) return;
    await new Promise((done) => setTimeout(done, 900));
    if (this.#dead) return;
    try {
      const { Hinted } = await import("./hints");
      const { scene } = this.#place;
      const hinted = await Hinted.load(
        hint.grows,
        { ...stage, picture: (url) => this.#picture(url) },
        ({ group }) => this.#gl.compileAsync(group, this.#camera, scene),
      );
      if (this.#dead) return hinted.dispose();
      this.#hinted = hinted;
      hinted.show(this.#place, this.#data.walk);
    } catch (e) {
      if (!this.#dead) console.warn("What shows the way can't come:", e);
    }
  }
  /** Without it the street is only walked in. */
  #learned() {
    return this.#o.play?.().catch((e) => void console.warn("What is learned here can't come:", e));
  }
  #playing(
    play: NonNullable<Awaited<ReturnType<NonNullable<TownOptions["play"]>>>>,
    stage: Stage,
    light: boolean,
  ) {
    return play.make({
      stage,
      light,
      color: characterById(this.#o.character).power.color,
      memory: play.memory,
      onTask: (task) => {
        if (task) this.hush();
        this.#o.onTask?.(task);
      },
      onSound: (name) => this.#o.sound.play(name),
      power: (at) => this.power([...at], 0, 1.6),
      glad: () => this.glad(),
      over: (make) => this.over(make),
      visit: this.#o.visit,
      come: (x, z) => void this.#run("", [x, z]),
      door: (to) => this.#ways.door(to),
      leads: (to) => this.#leads(to),
      go: (to) => {
        if (!this.#leads(to)) return;
        this.stay();
        this.#off(to);
      },
    });
  }
  /** One can go there now, whether or not a gate of this street leads there. */
  #leads(to: string) {
    const { shut, closed } = this.#o;
    return !this.#gone && !shut?.includes(to) && !closed?.(to);
  }
  /** Where the app opens, what is learned comes by itself, after one can walk. Its programs are ready before it is seen. */
  async #follows(stage: Stage, light: boolean) {
    await new Promise((done) => setTimeout(done, 1500));
    const play = this.#dead ? null : await this.#learned();
    if (!play || this.#dead) return;
    const { scene } = this.#place;
    const was = new Set(scene.children);
    const made = this.#playing(play, stage, light);
    const own = scene.children.filter((o) => !was.has(o));
    scene.remove(...own);
    await Promise.all(own.map((o) => this.#gl.compileAsync(o, this.#camera, scene)));
    if (this.#dead) return made.dispose();
    scene.add(...own);
    this.#play = made;
  }
  /** The code of the street of the body, and its shapes. */
  async #bodily(url: string, count: (n: number) => void) {
    const [{ Body }, file] = await Promise.all([import("./body"), bytes(url, count, this.#bin.signal)]);
    return { Body, blob: unpack(file) };
  }
  /** The street of words, in the language that was chosen there. */
  async #writes(
    Street: typeof WordStreet,
    more: { Times: typeof Times; Press: typeof Press },
    walk: PlaceData["walk"],
    { goods }: { [name: string]: Texture | undefined },
  ) {
    // What is written on its pages is drawn once, and in the letters of the app.
    await document.fonts?.load('700 40px "Rubik Variable"', "Aaא").catch(() => []);
    const words = new Street({
      ...more,
      scene: this.#place,
      walk,
      goods: goods as Texture,
      shade: this.#shadow.clone(),
      signal: this.#bin.signal,
      onTask: (task) => {
        if (task) this.hush();
        this.#o.onTask?.(task);
      },
      onSound: (name) => this.#o.sound.play(name),
      mixer: () => this.#o.sound.mixer,
      glad: () => this.glad(),
      run: (x, z) => void this.#run("", [x, z]),
      guest: (which) => this.#guest(which),
      plays: {
        me: () => characterById(this.#o.character).id,
        player: () => this.#who ?? null,
        over: (make) => this.over(make),
      },
    });
    this.#words = words;
    this.#place.scene.add(words.group);
    this.#place.glows.push(words.group);
    await words.ready();
  }
  /** Somebody else of the world, who stands somewhere. Whoever plays isn't met. */
  async #guest(which: number | string): Promise<Came> {
    const { from, ...colours } = this.#o.place.people;
    const paint = { inked: false, light: new Vector3(...from), shadow: 0, ...colours };
    const id = typeof which === "string" ? which : cast(characterById(this.#o.character).id)[which];
    const is = characterById(id ?? "runner");
    // Whoever is only a number stands further off, and nobody comes along to help. A friend is seen from near.
    const far = typeof which === "number";
    const alone =
      far && is.power.helper
        ? { ...is, id: `${is.id}-guest`, power: { kind: "kick" as const, color: is.power.color } }
        : is;
    const who = await summon(alone, paint, () => this.#o.calm, this.#bin.signal, undefined, far);
    unmarked(who);
    who.gather();
    await this.#gl.compileAsync(who.group, this.#camera, this.#place.scene);
    this.#guests.push(who);
    return { who, id: is.id, he: is.voice === "him" };
  }
  /** They come once and stay as long as the place does. */
  readonly #guests: Player[] = [];

  #rings(spots: readonly Spot[]): Rings {
    const circles = new Circles(PAINT, LIGHT, spots.length, false);
    spots.forEach((s, i) => {
      circles.place(i, s.x, s.z);
      if (s.name && !s.leads) circles.size(i, QUIET);
    });
    return circles;
  }
  /** The globe that turns takes the place of the painted one, when it is here. Without a net the painted one stays. */
  async #earth(light: boolean) {
    try {
      const { Globe } = await import("./globe");
      const old = this.#place.apart.get("globe-ball");
      const globe = await Globe.load({
        gl: this.#gl,
        scene: this.#place.scene,
        old,
        stand: this.#place.apart.get("globe-foot"),
        wears: old?.material.uniforms.map?.value,
        signal: this.#bin.signal,
        light,
        calm: this.#o.calm,
        onSays: (says) => this.#o.onGlobe?.(says),
        onDial: (dial) => this.#o.onDial?.(dial),
        onSound: (name) => this.#o.sound.play(name),
        onNext: (files) => {
          // A gate that one runs to after this asks for its place once more.
          this.#next = "";
          void ahead(async () => files);
        },
      });
      if (this.#dead) return globe.dispose();
      this.#globe = globe;
    } catch (e) {
      if (!this.#dead) console.warn("The globe can't come:", e);
    }
  }

  /** What is seen through the gates, those in front of the player first. One picture at a time. */
  async #views() {
    const { x, z } = this.#at;
    const front = ({ x: a, z: b }: { x: number; z: number }) =>
      -((a - x) * Math.sin(this.#turn) + (b - z) * Math.cos(this.#turn));
    for (const { to } of [...this.#data.gates].sort((a, b) => front(a) - front(b))) {
      // Through a closed gate one sees only light.
      if (this.#shown.has(to) || this.#o.closed?.(to) || to === this.#o.place.lying?.to) continue;
      if (this.#o.place.gates?.some((g) => g.to === to)) continue;
      this.#shown.add(to);
      try {
        const way = this.#ways.has(to) && viewOf(to);
        const view = await this.#picture(way || (views[to] ?? ""));
        if (this.#dead) return;
        if (way) this.#ways.show(to, view);
        else this.#gates.show(to, view);
      } catch {
        // The gate stays full of light, and works.
        if (this.#dead) return;
      }
    }
    for (const { url, far } of this.#ways.more) {
      const view = await this.#picture(url).catch(() => null);
      if (this.#dead) return;
      if (view) far.show(view);
    }
  }

  /** What waits at the ways through, such as a boat. It comes with the street behind it, and nobody waits for it. */
  async #waiting() {
    const { signal } = this.#bin;
    const all = this.#ways.brings(
      { bytes: (url) => bytes(url, undefined, signal), picture: (url) => this.#picture(url) },
      (to) => !this.#o.closed?.(to),
    );
    if (!all.length) return;
    await new Promise((done) => setTimeout(done, 700));
    for (const bring of all) {
      if (this.#dead) return;
      try {
        const it = await bring();
        if (this.#dead) return;
        await this.#gl.compileAsync(it, this.#camera, this.#place.scene);
        if (!this.#dead) it.visible = true;
      } catch (e) {
        if (!this.#dead) console.warn("What waits at a way through can't come:", e);
      }
    }
  }

  /** How much of what comes behind the closed gates is here, from 0 to 1. Those whose place has come open. */
  coming(share: number) {
    if (!this.#raf || this.#dead) return;
    this.#share = share;
    this.#open();
  }
  #open() {
    void this.#waiting();
    if (!this.#data.gates.some(({ to }) => !this.#shown.has(to) && !this.#o.closed?.(to))) return;
    void this.#views();
  }

  // ---- Who walks

  /** The light of the place on whoever is in it. The ground is painted, and rises: the shadow is a soft disc. */
  #paint() {
    const { from, ...colours } = this.#o.place.people;
    return { inked: false, light: new Vector3(...from), shadow: 0, ...colours };
  }
  /** Who lives here comes once the place can be played: nobody waits for him. */
  async #lives() {
    const { lives } = this.#o.place;
    if (!lives) return;
    try {
      const is = await summonHost(lives, this.#paint(), this.#o.calm, this.#bin.signal);
      if (this.#dead) return is.dispose();
      const { scene } = this.#place;
      await this.#gl.compileAsync(is.group, this.#camera, scene);
      if (this.#dead) return is.dispose();
      const post: [number, number, number] = [is.at.x, is.at.z, 0.32];
      this.#data.walk.posts.push(post);
      const shadow = new Mesh(this.#shadow.geometry, this.#shadow.material);
      shadow.scale.setScalar(1.15);
      scene.add(is.group, shadow);
      this.#host = { is, shadow, post };
      // His own place isn't in his way.
      is.find = (from, to) => {
        const walk = this.#data.walk;
        return wayTo({ ...walk, posts: walk.posts.filter((p) => p !== post) }, from, to);
      };
      this.#live?.meet?.(is);
    } catch (e) {
      if (!this.#dead) console.warn("Who lives here can't come:", e);
    }
  }
  #summon(id: string | null | undefined, onBytes?: (n: number) => void) {
    return summon(characterById(id), this.#paint(), () => this.#o.calm, this.#bin.signal, onBytes);
  }
  #become(who: Player) {
    const old = this.#who as Player | undefined;
    this.#who = who;
    who.onSound = (name) => this.#o.sound.play(name);
    unmarked(who);
    // Alone in this layer: a mirror looks only there, and so does the picture over a street that opens.
    who.group.traverse((o) => o.layers.enable(1));
    this.#place.scene.add(who.group);
    who.over(this.#over);
    old?.group.removeFromParent();
    old?.dispose();
  }
  /**
   * Nothing here shows which power comes, so a chosen one comes along with whoever plays: the first throw is already with
   * it. It is small, and whoever didn't choose waits for nothing.
   */
  async #chosen(who: Player) {
    if (!who.waits) return;
    try {
      await who.learn({ most: 1, mixer: () => this.#o.sound.mixer });
    } catch (e) {
      console.warn("The chosen power can't come:", e);
    }
  }
  /** Its other powers come after a while (characters/learn.ts). */
  #learn(who: Player) {
    return learn(who, {
      gl: this.#gl,
      scene: this.#place.scene,
      camera: this.#camera,
      warm: this.#warm,
      // One presses a sign, and is off to the next place.
      most: 1,
      mixer: () => this.#o.sound.mixer,
      gone: () => this.#dead || this.#who !== who,
      busy: () => this.#calls !== null || who.sending,
    });
  }
  /** Another character walks from here on, in the same spot. The one before stays until the new one is here. */
  async wear(id?: string | null): Promise<void> {
    this.#o.character = id;
    if (!this.#raf || this.#dead) return;
    try {
      const who = await this.#summon(id);
      await this.#chosen(who);
      // What it looks like is got ready now, so that nothing stops when it comes.
      await this.#gl.compileAsync(who.group, this.#camera, this.#place.scene);
      if (this.#dead || this.#o.character !== id) return who.dispose();
      this.#become(who);
      void this.#learn(who);
      who.glad();
    } catch (e) {
      if (!this.#dead) console.warn("This character can't come:", e);
    }
  }

  /** A jump, a somersault and a climb (moves/). Always one more way, and never the only one. */
  readonly #moves = new Moves();
  /** How much of the height of a jump the camera goes along with. A climb it follows all the way. */
  #lift = 0;
  /** The element that whoever climbs has before them now. */
  get climbs() {
    return this.#climbs;
  }
  #climbs: { z: number; symbol: string; name: string; colour: string } | null = null;
  /** The button for running is held, for how long, and whether the stick had a say meanwhile. */
  #runs: { t: number; steered: boolean } | null = null;
  /**
   * Held, one runs faster, wherever the stick leads. Without the stick one runs ahead, so that one thumb is enough. The
   * stick alone gets one everywhere too.
   */
  run(on: boolean) {
    if (on === !!this.#runs) return;
    this.#runs = on ? { t: 0, steered: false } : null;
    if (on) this.#o.sound.wake();
  }
  /** What was asked for with the same button: a touch jumps, and climbs before a wall, and so on (moves/). */
  does(ask: Ask = "tap") {
    if (this.#gone || this.#ways.going || (this.#view && !this.#view.free) || this.#globe?.on) return;
    if (this.#who.sending) return;
    const moves = this.#moves;
    const before = this.#ways.at();
    // Into a pool that is open one jumps, as one walks into it.
    if (ask !== "down" && before && !moves.busy && this.#ways.leaps(before)) return this.#ways.enter(before);
    const did = moves.does(ask);
    if (did === "climbs" || moves.leads) this.stay();
    if (did) this.#o.sound.play(did === "off" ? "tap" : "throw");
  }
  /** Beside the head of whoever climbs, in the world: to the right (1) or to the left (-1). */
  beside(side: 1 | -1): Point3 {
    const { climb } = this.#moves;
    return climb ? climb.at(climb.u + side * 1.05, climb.v + 0.95, 0.45) : [0, -99, 0];
  }
  /** What the action button does on the wall: this element, and no other. Whoever builds a molecule takes it along. */
  take() {
    const { lab } = this.#place;
    const at = this.#climbs;
    const told = at && lab?.picks(at.z);
    if (!told) return;
    const along = lab?.joins.takes(at.symbol);
    this.#told = along ? { ...told, text: "הוא נלקח, ומחכה על הרצפה עם האטומים האחרים." } : told;
    this.#o.sound.play("right");
    this.#o.onSaid?.(this.#told);
  }
  /** The stick or the keys: x goes right and y goes forward, from -1 to 1. */
  steer(x: number, y: number) {
    this.#stick = { x, y };
    if (!x && !y) return;
    this.#o.sound.wake();
    // A hand on the stick always decides.
    this.stay();
  }
  /** Where on the ground the player is. */
  get at(): { x: number; z: number } {
    return { x: this.#at.x, z: this.#at.z };
  }
  /** Where the player stands, and to which side of the world the stick leads when it is pushed forward. */
  get where(): { x: number; z: number; ahead: number } {
    const { from, aside } = this.#eye;
    return { x: this.#at.x, z: this.#at.z, ahead: this.#yaw + this.#glance.yaw + (from ?? aside) + Math.PI };
  }
  /** Where the feet of the player are on the page. */
  get feet() {
    return this.seen(this.#at);
  }
  /** What has just come about in the street of chemistry, the clearest first, for whoever wants to say more about it. */
  get made(): readonly Made[] {
    return this.#place?.lab?.made() ?? [];
  }
  /** What shows now where one can go on, such as the cloud over the pool. Null when nothing does, or when one can't go there yet. */
  get onward(): Onward | null {
    const { place, shut, closed } = this.#o;
    const open = (to?: string) => !!to && !shut?.includes(to) && !closed?.(to);
    if (this.#gone || this.#trip || this.#calls) return null;
    // Whoever is at a secret sees only that.
    if (this.#ways.door(this.#crossings.chosen?.to ?? "")) return null;
    const cloud = this.#place?.lab?.cloud;
    const hinted = this.#hinted?.awake ? this.#hinted.hint : null;
    const home = this.#home;
    const near = home && Math.hypot(home.at.x - this.#at.x, home.at.z - this.#at.z) < BACK;
    const all: Onward[] = [];
    if (cloud && open(place.cloud)) all.push({ ...cloud, to: place.cloud as string });
    if (hinted && open(place.hint?.to)) all.push({ ...hinted, to: place.hint?.to as string });
    if (near && open(home.to)) all.push(home);
    // What is behind whoever looks never takes the place of what they see.
    return all.find((o) => this.#shows(o.at)) ?? all[0] ?? null;
  }
  /** Whether a point of the world is in the picture now. */
  #shows(at: Vector3): boolean {
    const p = this.seen(at);
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    return !!p && p.x >= 0 && p.x <= w && p.y >= 0 && p.y <= h;
  }
  /** To where that leads. When one of the gates here does, one runs there and goes in as always. */
  goOn() {
    const { onward } = this;
    if (!onward) return;
    if (this.#data.gates.some((g) => g.to === onward.to)) return void this.goTo(onward.to);
    this.stay();
    this.#off(onward.to);
  }
  /** Where a point of the world is on the page, in pixels from the left and from the top, and how many of them a metre has there. Null when it is behind the camera. */
  seen(at: Vector3 | Point3): { x: number; y: number; metre: number } | null {
    const there = "clone" in at ? at.clone() : new Vector3(...at);
    const away = there.distanceTo(this.#camera.position);
    const { x, y, z } = there.project(this.#camera);
    if (z > 1) return null;
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    const tall = 2 * away * Math.tan((this.#camera.fov * Math.PI) / 360);
    return { x: ((x + 1) / 2) * w, y: ((1 - y) / 2) * h, metre: h / tall };
  }
  #says(told: Told | null) {
    this.#told = told;
    if (told) this.#o.onSaid?.(told);
  }
  /** Its words go away. */
  hush() {
    if (!this.#told) return;
    this.#told = null;
    this.#place.lab?.hush();
    this.#o.onSaid?.(null);
  }
  /** Runs by itself to the gate that leads to a place, and through it. False when there is no way. */
  goTo(to: string): boolean {
    const i = this.#data.gates.findIndex((g) => g.to === to);
    const gate = this.#data.gates[i];
    if (!gate || this.#gone) return false;
    // Where the place put somebody off its ways, as in another world, one goes straight round to the front of its own gate.
    const strays = !!gate.own && !!this.#stands();
    const front = [gate.x + 0.9 * Math.sin(gate.turn), gate.z + 0.9 * Math.cos(gate.turn)] as const;
    const way = strays ? { by: [[...front], [gate.x, gate.z]] as [number, number][], end: null } : this.#wayIn(to, i); // biome-ignore format: in a line
    if (!way) return false;
    this.#strays = strays;
    this.#calls = null;
    this.#trip = new OnFoot(to, way.by);
    this.#hurries = false;
    this.#ends = way.end;
    this.#gates.called = i;
    this.#o.onTrip?.(to);
    this.#fetch(to);
    return true;
  }
  #hurries = false;
  /** On this way there is no ground of the street to keep to. */
  #strays = false;
  #comesIn(to: string) {
    this.#ways.enter(to);
    if (this.#hurries) this.#ways.enter(to);
  }
  /** How one gets into a gate from here, from whatever side one comes. Without an end one runs into it. */
  #wayIn(to: string, i: number): { by: [number, number][]; end: End | null } | null {
    const open = (then: () => void) => () => void (this.#o.closed?.(to) || then());
    // Before what wakes up one waits.
    const wait = this.#ways.has(to) ? this.#ways.spot(to) : null;
    const c = this.#crossings.all[i] as Crossing;
    const by = wayInto(this.#data.walk, c, [this.#at.x, this.#at.z], wait);
    if (!by) return null;
    const [x, z] = by.at(-1) as [number, number];
    if (wait) return { by, end: { x, z, near: 0.4, arrives: open(() => this.#comesIn(to)) } };
    if (c.light === "around") return { by, end: { x, z, near: 0.5, arrives: open(() => this.#off(to)) } };
    return { by, end: null };
  }
  /** Runs by itself to one of the circles. */
  goToSpot(id: string): boolean {
    const spot = this.#o.spots?.find((s) => s.id === id);
    return !!spot && this.#run(id, [spot.x, spot.z]);
  }
  /** Circles to choose from: one walks into one of them. Null: they are gone. */
  choose(offer: Offer | null) {
    if (this.#picks) {
      this.#place.scene.remove(this.#picks.group);
      const at = this.#place.glows.indexOf(this.#picks.group);
      if (at >= 0) this.#place.glows.splice(at, 1);
      this.#picks.dispose();
      this.#picks = null;
      this.#o.onPick?.(-1);
    }
    if (!offer) return;
    this.#picks = new Picks(offer, PAINT, LIGHT, this.#camera.aspect < 1);
    this.#place.scene.add(this.#picks.group);
    this.#place.glows.push(this.#picks.group);
    // In the picture, and in none of the circles yet.
    this.#run("", [...offer.start]);
  }
  #picks: Picks | null = null;
  /** One of them was chosen: it is the right one, or it isn't. */
  chose(i: number, right: boolean) {
    this.#picks?.mark(i, right);
  }
  /** Runs by itself to one of them. */
  goToPick(i: number): boolean {
    const at = this.#picks?.at[i];
    return !!at && this.#run(`${PICK}${i}`, [at[0], at[1]]);
  }
  #run(to: string, at: [number, number]): boolean {
    const way = this.#gone ? null : wayTo(this.#data.walk, [this.#at.x, this.#at.z], at);
    if (!way) return false;
    this.#calls = null;
    this.#trip = new OnFoot(to, way);
    this.#ends = { x: at[0], z: at[1], near: 0.3 };
    this.#o.onTrip?.(to);
    return true;
  }
  /** This circle calls, until someone stands in it. Null: none does. */
  beckon(id: string | null) {
    if (!this.#circles) return;
    const i = this.#o.spots?.findIndex((s) => s.id === id) ?? -1;
    this.#circles.next = i;
    this.#circles.leads = this.#o.spots?.[i]?.leads ? i : -1;
  }
  /**
   * The camera goes to look at something, and the player waits there. Null: back to the player. `back`: the circle whose
   * button is still there then, until one walks: whoever got up from a bench stands behind it, and may sit down again.
   */
  look(view: View | null, back?: string) {
    if (view === this.#view) return;
    this.#back = view ? -1 : (this.#o.spots?.findIndex((s) => s.id === back) ?? -1);
    this.#view = view;
    this.#strolls = false;
    this.stay();
    const stand = this.#stands();
    if (stand) this.#run("", [stand[0], stand[1]]);
    if (!view?.free) return;
    // Forward is away from that camera, and it stays so when the camera comes back.
    this.#yaw = this.#faces() - this.#eye.aside;
  }
  /** The same at once, without any way there, for what changes while nobody sees it: in the dark. */
  cut(view: View) {
    this.look(view);
    this.stay();
    const tall = this.#camera.aspect < 1 ? "tall" : "wide";
    [this.#seen, this.#there] = [view[tall], 1];
    const stand = view.stand?.[tall];
    if (!stand) return;
    [this.#at.x, this.#at.z, this.#turn] = stand;
    this.#speed = 0;
    this.#moves.leap.rest();
  }
  /** The player sends its power to a point, around a ring that looks the way of `turn`. It is over when it landed. */
  async power([x, y, z]: [x: number, y: number, z: number], turn = 0, wide = 0.7): Promise<void> {
    // Eight corners are the most that one shape of light has.
    const points = Array.from({ length: 8 }, (_, i): [number, number] => {
      const a = (i / 8) * 2 * Math.PI;
      return [Math.sin(a) * wide, Math.cos(a) * wide];
    });
    await this.#who?.send({ points, at: new Vector3(x, y, z), turn, floor: 0 }, this.#yaw);
  }
  /** What the player does with its whole body for now, whoever plays. It is made for its body. Null: nothing. */
  over(make: ((o: Doer) => Doing) | null) {
    this.#over = make;
    this.#who?.over(make);
  }
  #over: ((o: Doer) => Doing) | null = null;
  /** The player stands where the view asks for it. */
  get stands(): boolean {
    const to = this.#stands();
    return !this.#trip && (!to || Math.hypot(to[0] - this.#at.x, to[1] - this.#at.z) < 0.06);
  }
  #stands() {
    // In a picture where one walks around, whoever walked is no longer asked to stand anywhere.
    if (this.#view?.free && this.#strolls) return undefined;
    return this.#view?.stand?.[this.#camera.aspect < 1 ? "tall" : "wide"];
  }
  /** The player is glad for a moment. */
  glad() {
    this.#who?.glad();
  }
  /** Stops going by itself. */
  stay() {
    if (!this.#trip && !this.#calls) return;
    this.#trip = null;
    this.#ends = null;
    this.#calls = null;
    this.#gates.called = -1;
    this.#o.onTrip?.(null);
  }
  /** Sends the power to a sign. Once it shines, the player sets off. */
  async #call(sign: Sign) {
    if (this.#gone || this.#calls === sign) return;
    this.stay();
    this.#calls = sign;
    this.#o.onTrip?.(sign.to);
    this.#fetch(sign.to);
    await this.#who.send({ points: outline(sign), at: sign.at, turn: sign.turn, floor: 0 }, this.#yaw);
    if (this.#dead || this.#calls !== sign) return;
    this.#gates.called = this.#data.gates.findIndex((g) => g.to === sign.to);
  }
  /** Stands still and draws nothing, as long as something covers all of it, such as the map. */
  rest(on: boolean) {
    if (this.#rests === on) return;
    this.#rests = on;
    if (!this.#raf || this.#dead) return;
    cancelAnimationFrame(this.#raf);
    this.meter.rest();
    this.#last = 0;
    if (!on) this.#raf = requestAnimationFrame(this.#tick);
  }
  /** The ring around the globe was turned by so many degrees. `slowly`: with an arrow, one step after the other. */
  spin(by: number, slowly?: boolean) {
    this.#globe?.spin(by, slowly);
  }
  /** The mark on the globe goes north or south. */
  climb(by: number) {
    this.#globe?.climb(by);
  }
  /** One step nearer to the globe, or with -1 one step further. */
  zoom(way: 1 | -1) {
    this.#globe?.zoom(way);
  }
  /** A finger came down on the ring while another one is on the globe: it goes there too. False: there is no other. */
  join(e: PointerEvent): boolean {
    if (!this.#globe?.fingers) return false;
    this.#canvas.setPointerCapture(e.pointerId);
    this.#press(e);
    return true;
  }
  /** A hint about what is asked where one stands. */
  hint() {
    this.#globe?.hint();
    this.#joins?.hint();
    this.#plays?.hint();
    this.#words?.hint();
  }
  /** Another one of the same kind, whose steps one turns oneself. One's own waits. */
  example(way: Showing) {
    if (this.#globe?.on) this.#globe.example(way);
    else {
      this.#joins?.example(way);
      this.#plays?.example?.(way);
      this.#words?.example(way);
    }
  }
  /** Takes an easier one instead of what is asked now. */
  easier() {
    if (this.#globe?.on) this.#globe.easier();
    else {
      this.#plays?.easier?.();
      this.#words?.easier();
    }
  }
  /** So much more or less of what the task sets, while it sets an amount. Gives how much really changed. */
  turn(by: number): number {
    return this.#globe?.on ? this.#globe.turn(by) : (this.#plays?.turn?.(by) ?? 0);
  }
  /** One of the points at the sides of the task was pressed. */
  point(id: string) {
    this.#plays?.point?.(id);
  }
  /** The place where one joins atoms or molecules, as long as one is there. */
  get #joins() {
    const joins = this.#place?.lab?.joins;
    return joins?.on ? joins : null;
  }
  /** What is learned in this street, as long as one is at it. */
  get #plays() {
    return this.#play?.on ? this.#play : null;
  }
  /** The names that stand in the landscape of a country that was found, where they are on the page now. */
  get signs(): readonly GlobeSign[] {
    return this.#globe?.signs ?? [];
  }
  /** One of them was pressed. */
  openSign(id: string) {
    this.#globe?.open(id);
  }
  /** What the button does: at the globe it chooses a country or goes back, and at a gate one goes in. */
  enter() {
    if (this.#globe?.on) return this.#globe.act();
    if (this.#joins) return this.#joins.act();
    if (this.#plays) return this.#plays.act();
    if (this.#words?.asks) return this.#words.act();
    this.goIn();
  }
  /** The door, from whatever side: into what somebody is at. What is closed is opened first, and then it waits for them. */
  goIn() {
    const { chosen } = this.#crossings;
    if (!chosen || this.#gone || this.#o.closed?.(chosen.to)) return;
    const { to } = chosen;
    // Whoever is on the way there already, and presses, is in a hurry.
    if (this.#trip?.to === to) {
      this.#hurries = true;
      return;
    }
    const before = this.#ways.at() === to;
    if (before && this.#ways.wants(to)) return this.#ways.enter(to);
    if (this.#ways.tool(to)) {
      if (before) return this.#ways.open(to);
      if (this.goTo(to) && this.#ends) this.#ends.arrives = () => this.#ways.open(to);
      return;
    }
    if (before) return this.#ways.enter(to);
    // What grows here leads there by itself, and so does a gate that nobody gets to.
    if (!this.goTo(to)) this.#off(to);
  }
  /** The arrow beside the door: the next one of those that are close by. */
  nextCrossing() {
    const next = this.#crossings.next();
    if (!next) return;
    this.#o.sound.play("tap");
    this.#regard.ask(next);
    // With less motion it is simply there.
    if (this.#o.calm) {
      this.#yaw = towards(next, this.#at.x, this.#at.z) - Math.PI - this.#eye.aside;
      this.#regard.drop();
    }
    this.#tells();
  }
  /** How it sounds to go there: further in, or back out to where this street belongs. */
  #inOrOut(to: string) {
    return homeOf(this.#o.place.id) === to ? "leave" : "enter";
  }
  #off(to: string) {
    this.#gone = true;
    this.#tells();
    this.#o.sound.play(this.#inOrOut(to));
    this.#o.onThrough?.(to);
  }

  /** How many pictures were drawn so far. */
  #count = 0;
  #steps = pacer();
  #tick = (now: number) => {
    if (this.#dead || this.#rests) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = (now - (this.#last || now)) / 1000;
    this.#last = now;
    this.meter.frame(now);
    this.#count++;
    this.#steps(gone, (dt, drawn) => {
      if (!this.#dead && !this.#rests) this.#frame(dt, drawn ? clamp(gone, 0, 0.4) : 0, drawn);
    });
    if (this.#fine.frame(now)) this.#fit();
    if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };

  /** `long`: on a slow phone more time has gone by than one step may take. What is shown for a while keeps to the clock. */
  #frame(dt: number, long = dt, drawn = true) {
    const { walk } = this.#data;
    const lead = this.#lead;
    const waits = this.#ways.going || (this.#view && !this.#view.free);
    let { x, y } = waits ? { x: 0, y: 0 } : this.#stick;
    const runs = waits || this.#moves.climb ? null : this.#runs;
    if (runs) {
      runs.t += dt;
      runs.steered ||= !!x || !!y;
      if (!runs.steered && runs.t > AHEAD) {
        y = 1;
        this.stay();
      }
    }
    let much = Math.min(1, Math.hypot(x, y));
    // The power is on its way, or has just arrived: then it is time to go.
    if (this.#calls && this.#gates.called >= 0 && !this.#who.sending && !this.goTo(this.#calls.to))
      this.stay();
    const trip = this.#trip?.next(this.#at.x, this.#at.z, this.#turn, dt) ?? null;
    if (this.#trip && !trip) this.stay();
    const end = this.#ends;
    if (end && Math.hypot(end.x - this.#at.x, end.z - this.#at.z) < end.near) {
      const { to } = this.#trip ?? {};
      this.stay();
      if (to) this.#crossings.choose(to);
      end.arrives?.();
    }
    if (trip) much = trip.much;
    // Whoever is led somewhere stops there, and doesn't run on past it.
    const ends = this.#trip?.to === "" ? this.#ends : null;
    if (ends && Math.hypot(ends.x - this.#at.x, ends.z - this.#at.z) < 1.1) much = Math.min(much, 0.25);
    const before = this.#turn;
    const want = trip
      ? WALK + ((RUN - WALK) * (much - 0.25)) / 0.75
      : much > 0.12 && !this.#gone
        ? runs
          ? SPRINT
          : much < 0.6
            ? WALK
            : RUN
        : 0;
    this.#speed += (want - this.#speed) * (1 - Math.exp(-dt * 7));
    this.#looked = this.#finger ? 0 : this.#looked + dt;
    if (want) {
      if (!trip) this.#strolls = true;
      const to = trip
        ? trip.way
        : this.#view
          ? Math.atan2(x, -y) + this.#faces()
          : steer(this.#eye, x, -y, this.#yaw + this.#glance.yaw);
      this.#turn += clamp(angle(to - this.#turn) * 9, -7, 7) * dt;
      // On a trip the camera comes round behind, slowly, unless someone is looking around.
      if (trip && !this.#view) {
        const off = angle(this.#turn - Math.PI - this.#yaw);
        this.#yaw += clamp(off * 1.5, -1.1, 1.1) * dt * Math.min(1, Math.max(0, this.#looked - 0.8));
      }
    } else {
      this.#eye.held = undefined;
      this.#eye.from = undefined;
      const to = this.#stands();
      if (to && !this.#who.sending) {
        this.#turn += angle(to[2] - this.#turn) * (1 - Math.exp(-dt * 6));
        // The last bit of the way, so that a hand reaches what it should.
        const k = Math.hypot(to[0] - this.#at.x, to[1] - this.#at.z) < 0.6 ? 1 - Math.exp(-dt * 6) : 0;
        this.#at.x += (to[0] - this.#at.x) * k;
        this.#at.z += (to[1] - this.#at.z) * k;
      }
      // It faces what it sends its power to, the globe that it turns, and what it builds.
      const facing =
        this.#who.sending && this.#who.wants !== null
          ? this.#who.wants
          : this.#globe?.on
            ? this.#globe.facing(this.#at.x, this.#at.z)
            : ((this.#joins ?? this.#plays ?? this.#words)?.facing(this.#at.x, this.#at.z) ??
              (this.#regard.to && towards(this.#regard.to, this.#at.x, this.#at.z)));
      if (facing !== null) this.#turn += angle(facing - this.#turn) * (1 - Math.exp(-dt * 8));
    }
    const at = this.#at;
    const old = { x: at.x, z: at.z };
    const moves = this.#moves;
    // A roll gets one on, also from standing.
    const goes = Math.max(this.#speed, this.#ways.going ? 0 : moves.leap.pushes);
    if (goes > 0.05 && !moves.leads) {
      const on: [number, number] = [
        at.x + Math.sin(this.#turn) * goes * dt,
        at.z + Math.cos(this.#turn) * goes * dt,
      ];
      [at.x, at.z] = trip && this.#strays ? on : stand(walk, ...on);
    }
    if (lead && !want) this.#led(lead, dt);
    this.#hold();
    // Steps and bridges are climbed smoothly.
    if (this.#ways.going) at.y = lead?.y ?? at.y;
    else {
      // On steep stairs the feet hurry, or they would be inside the steps on the way up.
      const up = height(walk, at.x, at.z) - at.y;
      at.y += up * (1 - Math.exp(-dt * (Math.abs(up) > 0.2 ? 30 : 14)));
    }
    this.#leaps(dt, x, y);
    // How fast it really went: a wall in the way stops the legs too.
    const quick = Math.hypot(at.x - old.x, at.z - old.z) / (dt || 1);
    const went =
      moves.leads || !dt ? 0 : lead && !want ? (lead.rides ? 0 : quick) : Math.min(this.#speed, quick);
    const upright = this.#camera.aspect < 1;
    this.#who.move(
      dt,
      {
        x: at.x,
        y: at.y + (this.#ways.going ? 0 : moves.leap.high),
        z: at.z,
        facing: this.#turn,
        speed: went,
        turn: dt > 0 ? (this.#turn - before) / dt : 0,
      },
      { upright },
    );
    this.#shadow.position.set(at.x, at.y + 0.02, at.z);
    const host = this.#host;
    if (host) {
      host.is.at.y = height(walk, host.is.at.x, host.is.at.z);
      host.is.step(dt, at);
      const { x, y, z } = host.is.at;
      host.shadow.position.set(x, y + 0.02, z);
      [host.post[0], host.post[1]] = [x, z];
    }
    this.#feel(dt, much);
    this.#regards(dt, want > 0);

    const rises = this.#body?.rises(at.x, at.z) ?? 0;
    const far = (this.#o.place.back ?? FAR)[upright ? "tall" : "wide"] + RISES.back * rises;
    const rest = (this.#o.place.tilt?.[upright ? "tall" : "wide"] ?? 0.02) + RISES.tilt * rises;
    if (rest !== this.#rest) {
      // Whoever turned the camera keeps what they see.
      if (Math.abs(this.#pitch - this.#rest) < 0.01) this.#pitch = rest;
      this.#rest = rest;
    }
    const { lab } = this.#place;
    // A chosen element comes down from behind its words, unless a finger is turning the picture.
    if (this.#told && !this.#finger)
      this.#pitch = clamp(this.#pitch - (lab?.rise(this.#camera) ?? 0) * dt * 2.2, -0.55, 0.4);
    const { holds } = this.#o.place;
    const held = holds
      ? holds.much * clamp(holds.near + 1 - at.z, 0, 1) * clamp(2 * Math.cos(this.#yaw) - 0.6, 0, 1)
      : 0;
    const middle = at.x * (1 - held);
    const high = at.y + this.#lift;
    // On a wall one is where nobody walks, and the camera stays before it.
    const [cx, cz] = moves.leads ? stand(walk, middle, at.z) : [middle, at.z];
    follow(walk, this.#eye, cx, high, cz, this.#yaw, this.#pitch, far, dt);
    const yaw = this.#yaw + this.#eye.aside;
    this.#camera.position.set(...eyeAt(walk, cx, high, cz, yaw, this.#pitch, this.#eye.back));
    this.#camera.lookAt(
      cx - Math.sin(yaw) * 2,
      high + 2.1 - Math.sin(this.#pitch) * 1.6,
      cz - Math.cos(yaw) * 2,
    );
    this.#watch(dt);
    // To look somewhere turns the camera only for the next picture, and whoever follows now asks where things are in this one.
    this.#camera.updateMatrixWorld();
    if (!this.#o.calm) this.#place.time.value += dt;
    this.#circles?.step(dt, this.#looks ? -1 : this.#spot, this.#o.calm);
    // While one chooses, only the circles of the question are there.
    if (this.#circles) this.#circles.group.visible = !this.#picks;
    this.#wake();
    for (const f of this.#falls) f.step(long, this.#at.x, this.#at.z, this.#camera);
    const { chosen, near } = this.#crossings;
    const meant = chosen ? this.#data.gates.findIndex((g) => g.to === chosen.to) : -1;
    const here = !this.#live?.elsewhere;
    this.#gates.group.visible = this.#ways.group.visible = this.#place.stands.visible = here;
    this.#gates.step(dt, meant, this.#camera.position, at, this.#o.calm);
    const called = this.#data.gates[this.#gates.called]?.to;
    this.#glow?.step(dt, { near, chosen: chosen?.to, called }, at, this.#o.calm);
    // It draws small pictures of its own, so it comes before the one that is shown.
    if (!this.#calls && !this.#who.sending && this.#speed < 0.05) this.#warm.step(this.#gl, this.#camera);
    const { clientWidth, clientHeight } = this.#canvas;
    const globe = this.#globe;
    this.#live?.step(long, this.#camera.position, this.#camera, [clientWidth, clientHeight, this.#pixels]);
    if (!this.#seen) this.#camera.fov = upright ? 66 : 50;
    this.#picks?.turn(upright);
    this.#picks?.step(dt, this.#steep(), this.#o.calm);
    this.#names?.step(dt, this.#camera, clientHeight, at, {
      leads: (this.#circles?.leads ?? -1) >= 0,
      off: !!this.#view || !!this.#seen,
      aside: this.#side !== null,
      calm: this.#o.calm,
    });
    this.#aside(dt);
    if (globe) {
      globe.step(dt, at.x, at.z, this.#camera, [clientWidth, clientHeight]);
      // The camera of the street waits on the same side.
      if (globe.on) this.#comes(globe.side, dt);
    }
    if (this.#joins) this.#comes(this.#joins.side(upright), dt);
    if (this.#plays && !this.#plays.loose) this.#comes(this.#plays.side, dt);
    // At the globe the picture belongs to it, and no name of something else stands on a country.
    // While a sign leads there the names over the places wait, or the same is said twice, and also where the words of a
    // hint stand. A name is there or it isn't, and never stays half there.
    const other = globe?.on || this.#guide || this.#hinted?.awake || this.#moves.climb;
    this.#waits += ((other ? 1 : 0) - this.#waits) * (this.#o.calm ? 1 : 1 - Math.exp(-dt * 7));
    const [first, second] = this.#named(dt, globe?.on ? 1 : this.#waits);
    if (!this.#left) this.#play?.step(dt, at, this.#camera, first, [clientHeight, this.#pixels]);
    this.#guides(dt);
    this.#glances(dt);
    if (this.#words?.on) this.#comes(this.#words.side, dt);
    if (!this.#left) this.#words?.step(dt, at, this.#camera, [clientWidth, clientHeight], this.#o.calm);
    if (!this.#left)
      this.#body?.step(
        dt,
        this.#camera.position,
        this.#camera,
        [clientWidth, clientHeight, this.#pixels],
        at,
      );
    for (const who of this.#guests) who.spare(this.#camera, clientHeight);
    const side = this.#o.spots?.[this.#spot]?.side;
    if (side !== undefined && !this.#view && this.#looked > 0.6 && this.#speed < 0.5) this.#comes(side, dt);
    if (!this.#left)
      lab?.step(dt, at, this.#camera, [clientWidth, clientHeight, this.#pixels], this.#o.calm, second);
    if (this.#told && lab && !lab.near(this.#told.key)) this.hush();
    const hinted = this.#left ? null : this.#hinted;
    const quiet = this.#ways.at() === this.#o.place.hint?.to || this.#o.grows?.() === false;
    hinted?.step(dt, at, clientHeight * this.#pixels, quiet);
    if (hinted?.awake) this.#fetch(this.#o.place.hint?.to ?? "");
    this.#through(dt, trip ? 1 : much, drawn);
  }
  /** What was last said about it. */
  #can = "null undefined";
  /** What is beyond walking: a jump, a roll or a climb. */
  #leaps(dt: number, x: number, y: number) {
    const [moves, at] = [this.#moves, this.#at];
    const lifted = this.#ways.going ? null : (this.#live?.lifts?.() ?? null);
    if (!lifted) moves.leap.rode();
    if (this.#ways.going) this.#jumpsIn(dt);
    else if (lifted) moves.leap.rides(dt, lifted.high, lifted.way);
    else {
      const stick = { x, y };
      const heads = Math.hypot(x, y) > 0.2 ? this.where.ahead + Math.atan2(-x, y) : null;
      const now = { x: at.x, z: at.z, turn: this.#turn, floor: at.y, speed: this.#speed, stick, heads };
      const to = moves.step(dt, now);
      if (to.leads) [at.x, at.z, this.#turn] = [to.x, to.z, to.turn];
      if (to.did === "lands" || to.did === "rolls") this.#o.sound.play("step");
    }
    const { climb, leap } = moves;
    // Whoever wants less motion keeps a quiet picture, and on a wall they are still seen.
    const lift = leap.high * (moves.onWall ? 1 : this.#o.calm ? 0 : 0.34);
    this.#lift += (lift - this.#lift) * (1 - Math.exp(-dt * (climb ? 7 : moves.onWall ? 13 : 5)));
    // The camera stands before the wall, unless a finger turns it.
    if (climb && this.#looked > 0.8) this.#comes(climb.wall.turn, dt);
    this.#climbs = this.#place.lab?.climbed(climb) ?? null;
    const { can } = moves;
    const says = `${can} ${this.#climbs?.symbol}`;
    if (says !== this.#can) {
      this.#can = says;
      this.#o.onCan?.(can);
      this.#o.onClimb?.(this.#climbs);
    }
    this.#who.acts = moves.busy || this.#who.acts ? { moves, speed: this.#speed } : null;
  }
  #inside = false;
  /** On the way into a pool the way itself says how high one is (ways/puddle.ts). */
  #jumpsIn(dt: number) {
    const { leap } = this.#moves;
    if (!this.#ways.leaps(this.#ways.going ?? "")) return;
    const y = Math.max(0, this.#lead?.y ?? 0);
    if (!this.#inside) {
      leap.drop(0, 4);
      leap.ran = true;
      this.#inside = true;
    } else if (leap.phase === "air") {
      if (dt > 0) leap.up = (y - leap.high) / dt;
      leap.t += dt;
      leap.high = y;
      // On the other side one comes down on one's feet.
      if (!y && !this.#lead?.hidden && leap.t > 0.9) leap.lands();
    } else leap.step(dt, this.#at.y, 0);
  }
  /** Whoever comes to a crossing looks at it once, unless something else has the picture. */
  #regards(dt: number, walks: boolean) {
    const r = this.#regard;
    const plays = this.#plays && !this.#plays.loose;
    const other =
      this.#finger || this.#view || this.#picks || this.#globe?.on || this.#joins || plays || this.#words?.on;
    if (this.#trip || this.#calls || this.#gone || this.#o.calm || other) return r.drop();
    const by = r.step(dt, this.#yaw + this.#eye.aside + Math.PI, this.#at.x, this.#at.z, walks);
    if (!by) return;
    this.#yaw += by;
    // Whoever walks on goes straight on.
    if (this.#eye.held !== undefined) this.#eye.from = (this.#eye.from ?? this.#eye.aside) - by;
  }
  /**
   * Whether what the place leads to is out of the picture or behind something, and on which side. It has to stay so for a
   * moment, so that nothing flickers.
   */
  #aside(dt: number) {
    const spot = this.#o.spots?.[this.#circles?.leads ?? -1];
    let side: "left" | "right" | null = null;
    if (spot && !this.#view && !this.#trip) {
      const at = this.#sees([spot.x, 0.1, spot.z], !!this.#side);
      if (!at.seen) side = at.side;
    }
    this.#since = side === this.#side ? 0 : this.#since + dt;
    if (this.#since < 0.2 && !(this.#view || this.#trip)) return;
    this.#since = 0;
    if (side === this.#side) return;
    this.#side = side;
    this.#o.onAside?.(side);
  }
  /** Whether a point of the street is in the picture and nothing hides it, and on which side it lies. `was`: it wasn't before. */
  #sees(at: readonly [x: number, y: number, z: number], was: boolean) {
    const c = this.#camera;
    point.set(...at).applyMatrix4(c.matrixWorldInverse);
    const wide = Math.tan((c.fov * Math.PI) / 360) * c.aspect;
    const out = point.z > -0.5 ? 9 : Math.abs(point.x) / (-point.z * wide);
    const { x, y, z } = c.position;
    return {
      side: point.x < 0 ? ("left" as const) : ("right" as const),
      seen:
        out <= (was ? 0.9 : 1) &&
        Math.hypot(at[0] - x, at[2] - z) < SIGHT &&
        !hides(this.#data.walk, [x, y, z], [...at]),
    };
  }
  /** All that one learns from in this street, whatever it is made of. */
  get #teaches(): readonly Learned[] {
    return [this.#play, this.#place.lab?.joins, this.#words].filter((l) => !!l);
  }
  /** Whoever isn't where one learns sees it, or a sign that leads there, and is called when they don't get to it. */
  #guides(passed: number) {
    // A few times in a second is enough, and looking for what hides each of them in every picture isn't free.
    this.#sought += passed;
    if (this.#sought < SEEKS) return;
    const dt = this.#sought;
    this.#sought = 0;
    const learned = this.#teaches;
    const all = learned.flatMap((l) => l.goals);
    if (!all.length) return;
    const { x, z } = this.#at;
    // A door shows its button from afar, and one is only at it right before it.
    const { chosen } = this.#crossings;
    const now = this.#arrive.step(dt, {
      at: learned.some((l) => l.on),
      busy: !!(
        this.#left ||
        this.#gone ||
        this.#trip ||
        this.#calls ||
        this.#view ||
        this.#picks ||
        this.#moves.climb ||
        this.#globe?.on ||
        (chosen && Math.hypot(chosen.x - x, chosen.z - z) < AT_DOOR)
      ),
      goals: all.map(({ id, at, sight }) => ({
        id,
        far: Math.hypot(at[0] - x, at[1] - z),
        ...this.#spots(at, sight),
      })),
    });
    for (const l of learned) l.calls(now?.calls && !now.sign ? now.id : null);
    const goal = now?.sign && all.find((g) => g.id === now.id);
    const key = goal ? `${goal.id} ${now.sign} ${now.calls}` : "";
    if (key === this.#guide) return;
    this.#guide = key;
    this.#o.onGuide?.(
      goal && now.sign
        ? { id: goal.id, name: goal.name, drawing: goal.drawing, side: now.sign, calls: now.calls }
        : null,
    );
  }
  /**
   * Where there is both a play and a laboratory only the one that is nearer shows its names. Gives how much each of them
   * is quiet, from 0 to 1.
   */
  #named(dt: number, other: number): [play: number, lab: number] {
    const joins = this.#place.lab?.joins;
    if (!this.#play || !joins) return [other, other];
    const { x, z } = this.#at;
    const far = (l: Learned) => Math.min(...l.goals.map(({ at }) => Math.hypot(at[0] - x, at[1] - z)));
    // Between two that are as near it doesn't jump from one to the other.
    if (Math.abs(far(joins) - far(this.#play)) > 1) this.#lab = far(joins) < far(this.#play);
    this.#much += ((this.#lab ? 1 : 0) - this.#much) * (this.#o.calm ? 1 : 1 - Math.exp(-dt * 7));
    // The one before goes first.
    return [Math.max(other, Math.min(1, this.#much * 2)), Math.max(other, Math.min(1, 2 - this.#much * 2))];
  }
  /** Whose names are shown: of the laboratory or of the play, and how much so, from 0 to 1. */
  #lab = false;
  #much = 0;
  /** One sees the thing itself, or the place before it where one stands for it. */
  #spots(at: PlayGoal["at"], sight: PlayGoal["sight"]) {
    const was = !!this.#guide;
    const thing = this.#sees(sight, was);
    return thing.seen ? thing : { ...thing, seen: this.#sees([at[0], 0.3, at[1]], was).seen };
  }
  #sought = 0;
  readonly #arrive = new Arrive();
  #guide = "";
  /** How much the names over the places wait, from 0 to 1. */
  #waits = 0;
  /** Runs by itself to where one learns. */
  toGoal(id: string): boolean {
    const at = this.#teaches.flatMap((l) => l.goals).find((g) => g.id === id)?.at;
    return !!at && this.#run("", [at[0], at[1]]);
  }
  /**
   * A finger turns the camera of a play around the player. It stays as long as one looks, and then goes back softly to
   * where one sees what is asked.
   */
  #glances(dt: number) {
    const g = this.#glance;
    const free = !this.#plays || this.#plays.loose;
    if (free || this.#looked > GLANCE.stays) {
      const k = Math.exp(-dt * (this.#o.calm ? 99 : free ? 5 : 2.2));
      g.yaw *= k;
      g.pitch *= k;
      if (Math.abs(g.yaw) + Math.abs(g.pitch) < 0.002) g.yaw = g.pitch = 0;
    }
    if (!g.yaw && !g.pitch) {
      g.near = 1;
      return;
    }
    const { position, quaternion } = this.#camera;
    const middle = point.set(this.#at.x, this.#at.y + 1.1, this.#at.z).clone();
    const from = position.clone().sub(middle);
    const round = new Quaternion().setFromAxisAngle(new Vector3(0, 1, 0), g.yaw);
    const over = new Quaternion().setFromAxisAngle(
      new Vector3(1, 0, 0).applyQuaternion(quaternion).applyQuaternion(round),
      -g.pitch,
    );
    const turn = over.multiply(round);
    const to = from.clone().applyQuaternion(turn);
    // It comes nearer rather than into a wall. Where it stood in one before, nobody saw that wall.
    const { walk } = this.#data;
    const room = (v: Vector3, k: number) =>
      clear(walk, middle.x + v.x * k, middle.y + v.y * k, middle.z + v.z * k);
    let near = 1;
    if (!this.#plays?.whole && room(from, 1)) while (near > 0.3 && !room(to, near)) near -= 0.07;
    g.near += (near - g.near) * (1 - Math.exp(-dt * (near < g.near ? 14 : 4)));
    position.copy(middle).addScaledVector(to, g.near);
    position.y = Math.max(position.y, this.#at.y + 0.5);
    quaternion.premultiply(turn);
    this.#camera.updateMatrixWorld(true);
  }
  /** Which way the camera stands from what it looks at, while it stays and the player walks. */
  #faces() {
    const { from, to } = this.#view?.[this.#camera.aspect < 1 ? "tall" : "wide"] ?? {
      from: [0, 0, 1],
      to: [0, 0, 0],
    };
    return Math.atan2((from[0] ?? 0) - (to[0] ?? 0), (from[2] ?? 0) - (to[2] ?? 0));
  }
  /** How steeply the camera looks down, in radians. */
  #steep() {
    return Math.asin(clamp(-this.#camera.getWorldDirection(point).y, 0, 1));
  }
  #side: "left" | "right" | null = null;
  #since = 0;
  /** The camera of the street comes round to a side while something else has the picture. */
  #comes(side: number, dt: number) {
    const by = angle(side - this.#yaw) * (1 - Math.exp(-dt * 3));
    this.#yaw += by;
    // Whoever is on the way there goes straight on, and isn't led past it by a stick that is held the same way.
    if (this.#eye.held !== undefined) this.#eye.from = (this.#eye.from ?? this.#eye.aside) - by;
    this.#pitch += (this.#rest - this.#pitch) * (1 - Math.exp(-dt * 3));
  }
  /** From afar it is only a place. A circle comes up as one gets near it, apart from the one that calls. */
  #wake() {
    const circles = this.#circles;
    if (!circles) return;
    circles.group.visible = !this.#looks;
    this.#o.spots?.forEach((s, i) => {
      const far = Math.hypot(s.x - this.#at.x, s.z - this.#at.z);
      circles.wake(i, i === circles.next ? 1 : clamp((WAKES - far) / 3, 0, 1));
    });
  }
  /** The camera on its way to what it was told to look at, or back. */
  #watch(dt: number) {
    const [to, tall] = [this.#view, this.#camera.aspect < 1];
    const goal = to?.[tall ? "tall" : "wide"];
    if (goal) this.#seen ??= goal;
    if (!this.#seen) return;
    this.#there = clamp(this.#there + (to ? dt : -dt) * (this.#o.calm ? 99 : 1.25), 0, 1);
    if (!goal && this.#there === 0) this.#seen = null;
    // From one thing to look at to another it glides as well.
    else if (goal) {
      const k = 1 - Math.exp(-dt * (this.#o.calm ? 99 : 3.2));
      const mix = (a: Shot["from"], b: Shot["from"]) =>
        a.map((v, i) => v + ((b[i] ?? v) - v) * k) as Shot["from"];
      const { from, to: at, fov } = this.#seen;
      this.#seen = { from: mix(from, goal.from), to: mix(at, goal.to), fov: fov + (goal.fov - fov) * k };
    }
    const own = tall ? 66 : 50;
    const k = this.#there * this.#there * (3 - 2 * this.#there);
    if (this.#seen) {
      const turn = this.#camera.quaternion.clone();
      this.#camera.position.lerp(point.set(...this.#seen.from), k);
      const at = this.#camera.position.clone();
      this.#camera.position.set(...this.#seen.from);
      this.#camera.lookAt(...this.#seen.to);
      this.#camera.quaternion.slerp(turn, 1 - k);
      this.#camera.position.copy(at);
    }
    this.#camera.fov = own + ((this.#seen?.fov ?? own) - own) * k;
    this.#camera.updateProjectionMatrix();
  }
  /** What the player does by itself while it waits at a way through: it walks to where it is led, and turns there. */
  #led({ x, z, turn, hidden }: Lead, dt: number) {
    const at = this.#at;
    this.#who.group.visible = !hidden;
    if (this.#ways.going) {
      at.x = x;
      at.z = z;
    }
    const [dx, dz] = [x - at.x, z - at.z];
    const far = Math.hypot(dx, dz);
    const to = far > 0.35 ? Math.atan2(dx, dz) : turn;
    this.#turn += angle(to - this.#turn) * (1 - Math.exp(-dt * 9));
    const step = Math.min(far, dt * Math.min(WALK, 0.35 + far * 4));
    if (far > 1e-4) [at.x, at.z] = [at.x + (dx / far) * step, at.z + (dz / far) * step];
  }
  /** The ways through: what they show now, and the picture of all of it. */
  #through(dt: number, much: number, drawn: boolean) {
    const ways = this.#ways;
    const { height: pixels } = this.#gl.getDrawingBufferSize(size);
    const { x, z } = this.#at;
    const free = !this.#trip && !this.#calls && !this.#who.sending;
    const means = this.#crossings.chosen?.to;
    this.#lead = ways.step(dt, { x, z, turn: this.#turn, much: free ? much : 0, free, means }, pixels);
    const { light } = ways;
    if (light) this.#place.shine(light.at, light.colour, light.much * 1.15);
    this.#who.beside = light && this.#shone(light);
    // Also for whoever stands behind it. For one who only runs past it comes quietly.
    const to = ways.at() ?? (means && ways.has(means) && this.#speed < 0.5 ? means : null);
    if (to) this.#bring(to);
    if (ways.going && !this.#gone) {
      this.#gone = true;
      this.#o.sound.play(this.#inOrOut(ways.going));
      this.#tells();
      // From here on it is drawn once more, over the street that opens.
      this.#shadow.layers.enable(1);
    }
    if (!drawn) return;
    const globe = this.#globe;
    ways.camera(this.#camera);
    if (!this.#left) {
      ways.before(this.#gl, this.#place.scene, this.#camera);
      const host = this.#host;
      const guests = [this.#shadow, this.#who.group, ...(host ? [host.shadow, host.is.group] : [])];
      const play = this.#play;
      if (!globe?.whole && !play?.whole)
        this.#place.draw(this.#gl, this.#camera, [...guests, ...ways.far(this.#camera)]);
      globe?.draw(this.#gl, this.#camera, guests);
      play?.draw?.(this.#gl, this.#camera, guests);
    } else this.#gl.clear();
    if (ways.draw(this.#gl, this.#camera)) {
      this.#gl.autoClear = false;
      this.#gl.clearDepth();
      this.#camera.layers.set(1);
      this.#gl.render(this.#place.scene, this.#camera);
      this.#camera.layers.set(0);
      this.#gl.autoClear = true;
    }
    if (!ways.done || this.#left || !ways.going) return;
    // Only the new street is on the screen now, and the player in it. All that was here makes room for it.
    this.#left = true;
    this.#place.empty([this.#who.group, this.#shadow]);
    for (const t of this.#held) t.dispose();
    this.#o.onThrough?.(ways.going, true);
  }
  /** How the light of a way through falls on the player: from between the two, and less from further away. */
  #shone({ at, colour, much }: NonNullable<Ways["light"]>): Player["beside"] {
    const { x, y, z } = this.#at;
    const far = Math.hypot(at.x - x, at.z - z);
    const k = Math.min(1, Math.max(0, (5 - far) / 3.4));
    shines.set(x + (at.x - x) * 0.45, y + 1.35, z + (at.z - z) * 0.45);
    return { at: shines, colour, much: much * 0.55 * k * k * (3 - 2 * k) };
  }
  /** Someone waits for this street, so it comes now and not quietly. */
  #bring(to: string) {
    if (this.#o.closed?.(to)) return void this.#shares.set(to, Math.min(0.95, this.#share));
    if (this.#asked === to) return;
    this.#asked = to;
    const files = filesOf(to);
    void bring(files, (share) => this.#shares.set(to, share));
  }
  /** What that was in the picture before. */
  #before: { g: GateSpot; side: 1 | -1 } | null = null;
  /** The gate that one is about to run through, and from which side: 1 is before it. */
  #into(): { g: GateSpot; side: 1 | -1 } | null {
    const { x, z } = this.#at;
    for (const g of this.#data.gates) {
      if (this.#ways.has(g.to)) continue;
      const [aside, ahead] = seenFrom(g, x, z);
      // What lies on the ground one walks over from its other edges, so one goes into it only from the front.
      const side = !g.lies && ahead < 0 ? -1 : 1;
      const to = -Math.cos(this.#turn - g.turn) * side;
      if (ahead * side > (g.lies ? -INTO : 0) && ahead * side < 0.75 && Math.abs(aside) < 1.1 && to > 0.6)
        return { g, side };
    }
    return null;
  }
  /** Nobody runs through a closed gate: the way ends just before it, and so does the run there. */
  #hold() {
    const at = this.#at;
    const into = this.#into();
    if (!into || !this.#o.closed?.(into.g.to)) return;
    const { g, side } = into;
    const short = 0.6 - seenFrom(g, at.x, at.z)[1] * side;
    if (short <= 0) return;
    at.x += Math.sin(g.turn) * short * side;
    at.z += Math.cos(g.turn) * short * side;
    this.stay();
  }
  /** What grows here and is awake is a crossing too, unless a gate here leads to the same place. */
  #grown(): Crossing | null {
    const { place, shut, closed } = this.#o;
    const ok = (to?: string): to is string =>
      !!to && !shut?.includes(to) && !closed?.(to) && !this.#data.gates.some((g) => g.to === to);
    const round = (to: string, x: number, z: number, r: number): Crossing => ({
      to,
      x,
      z,
      turn: 0,
      wide: r,
      deep: r,
      light: "around",
    });
    const { lab } = this.#place;
    if (lab?.cloud && ok(place.cloud)) return round(place.cloud, lab.pool[0], lab.pool[2], lab.pool[3]);
    const to = place.hint?.to;
    if (!this.#hinted?.awake || !ok(to)) return null;
    const { at, stops } = this.#hinted.hint;
    return round(to, at.x, at.z, stops ? Math.max(0.8, stops[3], stops[4]) : 0.8);
  }
  /** Tells what the button does, when that is something else now. */
  #tells() {
    const { chosen, near } = this.#crossings;
    const tool = chosen && !this.#gone ? this.#ways.tool(chosen.to) : undefined;
    const door = chosen && !this.#gone ? { to: chosen.to, tool, more: near.length > 1 } : null;
    const key = door ? `${door.to} ${tool?.name} ${door.more}` : "";
    if (key === this.#door) return;
    this.#door = key;
    this.#live?.means?.(door?.to ?? null);
    this.#o.onDoor?.(door);
  }
  /** What one is at: a crossing, a circle, and the gate one runs into. */
  #feel(dt: number, much: number) {
    const { x, z } = this.#at;
    if (this.#ways.going || this.#gone) this.#crossings.leave();
    else {
      // What one is led to inside of the street changes nothing.
      const leads = this.#calls?.to ?? this.#trip?.to;
      this.#crossings.only = this.#things.find(({ to }) => to === leads)?.to ?? null;
      this.#crossings.also = this.#grown();
      const was = this.#crossings.skip;
      this.#crossings.skip = this.#plays ? this.#ways.secret : null;
      // It has just opened, so the button means it, whatever else is close by.
      if (was && !this.#crossings.skip && !this.#ways.hidden(was)) this.#crossings.choose(was);
      const came = this.#crossings.step(x, z);
      this.#landed ??= [x, z];
      this.#walked ||= Math.hypot(x - this.#landed[0], z - this.#landed[1]) > 0.1;
      if (came === null) this.#regard.at(null, x, z, 0);
      else if (came && !came.met) {
        if (!this.#trip && this.#walked) this.#regard.at(came.to, x, z, this.#turn);
        if (this.#walked) this.#o.sound.play("tap");
        this.#fetch(came.to.to);
      }
    }
    this.#glow?.also(this.#crossings.also);
    this.#tells();
    const spots = this.#o.spots ?? [];
    if (much > 0.1 || this.#trip) this.#back = -1;
    const picks = this.#picks;
    if (picks) {
      // On the way to somewhere the circles that one only runs through aren't chosen from.
      const inside = picks.stands(x, z);
      const i = this.#trip && this.#trip.to !== `${PICK}${inside}` ? -1 : inside;
      if (i !== picks.here) {
        picks.here = i;
        if (i >= 0) this.#o.sound.play("tap");
        this.#o.onPick?.(i);
      }
      // Nobody goes away from it while they are still led to where it begins, whatever turn they take on the way.
      if (this.#trip?.to !== "" && picks.left(x, z)) this.#o.onAway?.();
    }
    const here = spots.findIndex((s) => Math.hypot(x - s.x, z - s.z) < (s.r ?? RADIUS) + 0.2);
    const on = this.#looks ? -1 : this.#back >= 0 ? this.#back : here;
    if (on !== this.#spot && !this.#looks) {
      this.#spot = on;
      if (on >= 0) this.#o.sound.play("tap");
      this.#o.onSpot?.(spots[on]?.id ?? null);
    }
    const { chosen } = this.#crossings;
    const closed = chosen && this.#o.closed?.(chosen.to) ? chosen.to : undefined;
    if (closed !== this.#waitsAt) {
      this.#waitsAt = closed;
      this.#o.onClosed?.(closed ?? null);
    }
    const was = this.#before;
    const into = this.#into();
    this.#before = into;
    this.#look(dt, much);
    this.#leave(dt, much);
    this.#pushed = into && much > 0.3 ? this.#pushed + dt : 0;
    if (this.#gone) return;
    // Some rings have nothing in the middle, and whoever runs is through before one could call it a push.
    const [aside, ahead] = was && !was.g.lies && !into ? seenFrom(was.g, x, z) : [9, 0];
    const through = was && ahead * was.side <= 0 && Math.abs(aside) < 1.2 ? was : null;
    const goes = this.#pushed >= PUSHED || (into && this.#trip?.to === into.g.to) ? into : through;
    if (goes && !this.#o.closed?.(goes.g.to)) this.#off(goes.g.to);
  }

  /** The place behind the gate that one runs towards comes while one is on the way. */
  #look(dt: number, much: number) {
    this.#ahead += dt;
    if (this.#ahead < LOOKS || much < 0.3) return;
    this.#ahead = 0;
    for (const g of this.#data.gates) {
      const [dx, dz] = [g.x - this.#at.x, g.z - this.#at.z];
      const far = Math.hypot(dx, dz);
      const towards = (dx * Math.sin(this.#turn) + dz * Math.cos(this.#turn)) / (far || 1);
      if (far < NEAR && towards > 0.92) this.#fetch(g.to);
    }
  }
  #fetch(to: string) {
    if (this.#next === to || this.#o.closed?.(to)) return;
    this.#next = to;
    const place = filesOf(to);
    void ahead(async () => (place.length ? place : ((await this.#o.files?.(to)) ?? [])));
  }
  /** Out of the place, where nothing stands at its end. */
  #leave(dt: number, much: number) {
    const { room, ends = [] } = this.#data.walk;
    const { x, z } = this.#at;
    const [dx, dz] = [Math.sin(this.#turn), Math.cos(this.#turn)];
    const over = ends.some(([side, from, to]) => {
      const [at, along, way] = side < 2 ? [x, z, dx] : [z, x, dz];
      const far = ((room[side] ?? 0) - at) * (side % 2 ? 1 : -1);
      return along > from && along < to && far < BODY + 0.08 && way * (side % 2 ? 1 : -1) > 0.55;
    });
    this.#out = over && much > 0.3 ? this.#out + dt : 0;
    // Once for each time one walks out.
    if (this.#out > OUT && this.#out - dt <= OUT && !this.#gone) this.#o.onOut?.();
  }

  // ---- Looking around, the size of the picture, and leaving

  /** How far a finger turned the camera of a play, and how near it came because of a wall. */
  readonly #glance = { yaw: 0, pitch: 0, near: 1 };
  #finger: {
    id: number;
    x: number;
    y: number;
    far: number;
    since: number;
    drawn: number;
    /** It moves something that is played, and not the camera. */
    held: Held | null;
  } | null = null;
  #press = (e: PointerEvent) => {
    this.#o.sound.wake();
    const globe = this.#globe;
    if (globe?.on && !this.#finger) {
      if (e.button > 0) return;
      this.#canvas.setPointerCapture(e.pointerId);
      const [x, y] = this.#on(e);
      const other = globe.fingers ? null : this.#o.onSecond?.();
      if (other) {
        this.#canvas.setPointerCapture(other.id);
        globe.press(
          other.id,
          ...this.#on({ clientX: other.x, clientY: other.y }),
          e.timeStamp / 1000,
          this.#count,
        );
      }
      return globe.press(e.pointerId, x, y, e.timeStamp / 1000, this.#count);
    }
    // While the camera stays there is nothing to look around for, but a circle may be pressed.
    if (this.#finger || (this.#looks && !this.#picks)) return;
    this.#canvas.setPointerCapture(e.pointerId);
    const held = this.#plays?.hold?.(...this.#among(e), this.#camera);
    this.#finger = {
      id: e.pointerId,
      x: e.clientX,
      y: e.clientY,
      far: 0,
      since: e.timeStamp,
      drawn: this.#count,
      held: held ?? null,
    };
  };
  /** The same, from 0 to 1. */
  #among({ clientX, clientY }: PointerEvent): [x: number, y: number] {
    const box = this.#canvas.getBoundingClientRect();
    return [(clientX - box.left) / box.width, (clientY - box.top) / box.height];
  }
  /** Where that is in the picture, in pixels of the page. */
  #on({ clientX, clientY }: { clientX: number; clientY: number }): [x: number, y: number] {
    const box = this.#canvas.getBoundingClientRect();
    return [clientX - box.left, clientY - box.top];
  }
  /** The wheel of a mouse, or two fingers on its pad, which a browser tells as a wheel with the control key. */
  #wheel = (e: WheelEvent) => {
    if (!this.#globe?.on) return;
    e.preventDefault();
    const step = e.deltaY * (e.deltaMode === 1 ? 33 : e.deltaMode === 2 ? 400 : 1);
    this.#globe.wheel(Math.exp(clamp(-step * (e.ctrlKey ? 0.01 : 0.0022), -1, 1)), ...this.#on(e));
  };
  #drag = (e: PointerEvent) => {
    if (this.#globe?.holds(e.pointerId))
      return this.#globe.move(e.pointerId, ...this.#on(e), e.timeStamp / 1000);
    const f = this.#finger;
    if (f?.id !== e.pointerId) return;
    if (f.held) return f.held(...this.#among(e));
    const [aside, down] = [(e.clientX - f.x) * 0.0052, (e.clientY - f.y) * 0.0032];
    if (this.#plays && !this.#plays.loose) {
      // What one learns there has the camera, and a finger still turns it: one is never held to one view.
      const g = this.#glance;
      const most = this.#plays.whole ? GLANCE.place : GLANCE.yaw;
      g.yaw = clamp(g.yaw - aside, -most, most);
      g.pitch = clamp(g.pitch + down, GLANCE.up, GLANCE.down);
    } else if (!this.#joins && !this.#words?.on && !this.#view) {
      this.#yaw -= aside;
      this.#pitch = clamp(this.#pitch + down, -0.55, 0.4);
    }
    f.far += Math.hypot(e.clientX - f.x, e.clientY - f.y);
    f.x = e.clientX;
    f.y = e.clientY;
  };
  #release = (e: PointerEvent) => {
    if (this.#globe?.holds(e.pointerId)) {
      const gone = e.type !== "pointerup" || !this.#raf;
      return this.#globe.lift(e.pointerId, e.timeStamp / 1000, this.#count, ...this.#on(e), gone);
    }
    const f = this.#finger;
    if (f?.id !== e.pointerId) return;
    this.#finger = null;
    if (f.held) return;
    // On a device that draws slowly a short touch takes long, and only few pictures went by.
    const short = e.timeStamp - f.since <= 500 || this.#count - f.drawn <= 3;
    if (e.type !== "pointerup" || f.far > 12 || !short || !this.#raf || this.#globe?.on) return;
    const box = this.#canvas.getBoundingClientRect();
    const sign = pointedAt(
      this.#signs,
      this.#data,
      this.#camera,
      [e.clientX - box.left, e.clientY - box.top],
      [box.width, box.height],
    );
    if (sign) return void this.#call(sign);
    if (this.#joins) return;
    if (this.#plays) {
      const to = this.#plays.tap(
        (e.clientX - box.left) / box.width,
        (e.clientY - box.top) / box.height,
        this.#camera,
      );
      return void (to && this.#run("", to));
    }
    const spot = this.#pressed(e.clientX - box.left, e.clientY - box.top, box.width, box.height);
    if (spot)
      return void (this.#picks ? this.goToPick(Number(spot.slice(PICK.length))) : this.goToSpot(spot));
    // While one looks at something only a gate that the place made itself can be gone to.
    if (this.#view)
      return this.#goesOut((e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height);
    const [x, y] = [(e.clientX - box.left) / box.width, (e.clientY - box.top) / box.height];
    const there = this.#body?.tap(x, y, this.#camera);
    if (there) return void this.#run("", [...there]);
    const met = this.#words?.tap(x, y, this.#camera);
    if (met?.to) return void this.#run("", [...met.to]);
    if (!met && this.#onOnward(e.clientX - box.left, e.clientY - box.top)) return this.goOn();
    const told = met ? met.told : this.#place.lab?.tap(x, y, this.#camera);
    if (!told) {
      this.hush();
      return met ? undefined : this.#goes(x, y);
    }
    this.#told = told;
    this.#o.sound.play("tap");
    this.#o.onSaid?.(told);
  };
  #goesOut(x: number, y: number) {
    const it = touched(rayOf(this.#camera, x, y), this.#data.walk, this.#things);
    const own = it && "to" in it && this.#o.place.gates?.some((g) => g.to === it.to);
    if (own && !this.goTo(it.to)) this.#off(it.to);
  }
  /** To what a finger touched: through it when it leads somewhere, and otherwise only up to it. */
  #goes(x: number, y: number) {
    const { walk } = this.#data;
    const it = touched(rayOf(this.#camera, x, y), walk, this.#things);
    if (!it) return;
    if ("to" in it) {
      const c = this.#crossings.all.find((c) => c.to === it.to);
      // Whoever walks on what lies on the ground touches it all the time. There the door is what one goes in by.
      if (!c || (it.high < 0.1 && farFrom(c, this.#at.x, this.#at.z) < (c.reach ?? 1))) return;
      const sign = this.#signs.find((s) => s.to === it.to && s.gate);
      return sign ? void this.#call(sign) : void this.goTo(it.to);
    }
    const [dx, dz] = [this.#at.x - it.x, this.#at.z - it.z];
    const far = Math.hypot(dx, dz) || 1;
    // Right before it, on the side from where one comes.
    const spot = stand(walk, it.x + (dx / far) * 0.05, it.z + (dz / far) * 0.05);
    if (Math.hypot(spot[0] - this.#at.x, spot[1] - this.#at.z) < THERE) return;
    if (this.#run("", spot)) this.#o.sound.play("tap");
  }
  #onOnward(x: number, y: number): boolean {
    const { onward } = this;
    const at = onward?.wide && this.seen(onward.at);
    if (!at) return false;
    const [wide, high] = [onward.wide * at.metre, Math.min(onward.wide * 0.6, onward.low) * at.metre];
    return Math.hypot((x - at.x) / wide, (y - at.y) / high) < 1;
  }
  /** The circle under a finger, if one is there. */
  #pressed(x: number, y: number, wide: number, high: number): string | null {
    let best: string | null = null;
    let near = 44;
    const picks = this.#picks?.at.map(([a, b], i) => ({ id: `${PICK}${i}`, x: a, z: b }));
    for (const s of picks ?? (this.#looks ? [] : (this.#o.spots ?? []))) {
      point.set(s.x, 0, s.z).project(this.#camera);
      const far = Math.hypot(((point.x + 1) / 2) * wide - x, ((1 - point.y) / 2) * high - y);
      if (point.z > 1 || far > near) continue;
      near = far;
      best = s.id;
    }
    return best;
  }
  #fit() {
    const w = this.#canvas.clientWidth;
    const h = this.#canvas.clientHeight;
    if (!w || !h) return;
    this.#gl.setPixelRatio(this.#pixels);
    this.#gl.setSize(w, h, false);
    this.#camera.aspect = w / h;
    this.#camera.fov = w < h ? 66 : 50;
    this.#camera.updateProjectionMatrix();
    this.#globe?.resize(w / h);
    // A new size empties the picture, so it is drawn again at once: waiting for the next frame would flash.
    if (this.#raf) this.#frame(0);
  }
  #hide = () => {
    this.meter.rest();
    this.#fine.rest();
    this.#last = 0;
    if (document.hidden) this.#o.sound.sleep();
    else this.#o.sound.wake();
  };
  #lost = (e: Event) => {
    e.preventDefault();
    if (this.#dead) return;
    this.dispose();
    this.#o.onLost?.();
  };
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#bin.abort();
    cancelAnimationFrame(this.#raf);
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    const c = this.#canvas;
    c.removeEventListener("webglcontextlost", this.#lost);
    c.removeEventListener("pointerdown", this.#press);
    c.removeEventListener("pointermove", this.#drag);
    c.removeEventListener("pointerup", this.#release);
    c.removeEventListener("pointercancel", this.#release);
    c.removeEventListener("wheel", this.#wheel);
    this.#pictures.dispose();
    this.#gates?.dispose();
    this.#glow?.dispose();
    this.#ways?.dispose();
    this.#live?.dispose();
    this.#play?.dispose();
    this.#names?.dispose();
    this.#picks?.dispose();
    this.#lying?.dispose();
    for (const f of this.#falls) f.dispose();
    this.#warm.stop();
    this.#globe?.dispose();
    this.#words?.dispose();
    this.#body?.dispose();
    this.#hinted?.dispose();
    this.#who?.dispose();
    this.#host?.is.dispose();
    this.#place?.dispose();
    this.#gl.dispose();
    // A phone keeps only a few of these, and frees one by itself only much later.
    this.#gl.forceContextLoss();
  }
}
