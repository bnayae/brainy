import {
  CircleGeometry,
  Mesh,
  NoColorSpace,
  PerspectiveCamera,
  RepeatWrapping,
  ShaderMaterial,
  type Texture,
  Vector2,
  Vector3,
  WebGLRenderer,
} from "three";
import { ahead, bring, build, type Files } from "../ahead";
import { characterById, type Player, summon } from "../characters";
import { learn } from "../characters/learn";
import { Warm } from "../characters/warm";
import { Meter, struggles } from "../street/meter";
import { Pictures } from "../street/place/place";
import { type Level, qualities, savedLevel, saveLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import { type Lead, movedBy, painted, readyWays, viewOf, Ways } from "../ways";
import { FAR } from "../ways/way";
import { type PlaceData, readPlace } from "./data";
import { lyingMap } from "./finished";
import { BEFORE, Gates } from "./gates";
import { Lying } from "./lying";
import { filesOf, type TownPlace, views } from "./places";
import { PlaceScene } from "./scene";
import { outline, pointedAt, type Sign, signsOf } from "./signs";
import { BODY, type Eye, eyeAt, follow, height, stand, steer } from "./walk";
import { OnFoot, type Trip, wayTo } from "./way";

const WALK = 1.7;
const RUN = 5.4;
/** How long one walks on at the end of a place until the map opens, in seconds. */
const OUT = 0.55;
/** How long one pushes against a gate until one goes in, in seconds. Running past it doesn't count. */
const PUSHED = 0.18;
/** How far onto something that lies on the ground one steps until one is in it, in metres. */
const INTO = 1.4;
/** From how far a gate that one runs towards is fetched ahead, in metres, and how often that is looked at, in seconds. */
const NEAR = 13;
const LOOKS = 0.5;
/** The fewest real pixels for each pixel of the page, on a device that is too slow for more. */
const FEWEST = 0.7;

export interface TownOptions {
  place: TownPlace;
  /** The place one comes from: one steps out of the gate that leads there. */
  from?: string;
  /** Who walks: an id from characters/list.ts. */
  character?: string | null;
  /** Less motion: water, wind and light stand still. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** The player came to the gate that leads to a place, or left it. */
  onGate?(to: string | null): void;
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
  /** The player came to a closed gate, or left it. */
  onClosed?(to: string | null): void;
  /** What a game behind a gate is made of. The places are known here. */
  files?(to: string): Promise<Files>;
  /** The phone took the 3D away. */
  onLost?(): void;
}
const shines = new Vector3();
const size = new Vector2();
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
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
  #lying?: Lying;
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
  /** Real pixels for each pixel of the page. It goes down when the phone can't keep up. */
  #pixels = 1;
  #at = new Vector3();
  /** Which way the player goes, and which way the camera looks from. */
  #turn = Math.PI;
  #yaw = 0;
  #pitch = 0.02;
  #speed = 0;
  #eye: Eye = { back: FAR.tall, aside: 0, goal: 0 };
  #stick = { x: 0, y: 0 };
  #gate = -1;
  #pushed = 0;
  /** For how long one walks on where the place ends. */
  #out = 0;
  #gone = false;
  #signs: Sign[] = [];
  /** Where the player goes by itself, and the sign it still sends its power to before that. */
  #trip: Trip | null = null;
  /** Where that way ends, when it is a way through that one waits at. */
  #waits: [number, number] | null = null;
  #calls: Sign | null = null;
  /** For how long nobody has turned the camera. */
  #looked = 9;
  #ahead = 0;
  /** What was asked for ahead, so that it isn't asked for again at every step. */
  #next = "";
  #picture!: (url: string, onBytes?: (n: number) => void) => Promise<Texture>;
  #shown = new Set<string>();
  /** Where the closed gate leads that the player stands at. */
  #waitsAt: string | undefined;
  /** What the player does with its whole body for now. */
  #doing: Parameters<Player["over"]>[0] = null;
  #rests = false;
  #raf = 0;
  #last = 0;
  #dead = false;
  #resize: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, options: TownOptions) {
    this.#canvas = canvas;
    this.#o = options;
    this.#gl = new WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    canvas.addEventListener("webglcontextlost", this.#lost);
    canvas.addEventListener("pointerdown", this.#press);
    canvas.addEventListener("pointermove", this.#drag);
    canvas.addEventListener("pointerup", this.#release);
    canvas.addEventListener("pointercancel", this.#release);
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
    const [{ place: data, parts }, who, lies, tex, paints] = await Promise.all([
      readPlace(file, count, signal, this.#o.shut, movedBy(ways)),
      this.#summon(id, count),
      place.lying && !this.#o.shut?.includes(place.lying.to)
        ? this.#picture(lyingMap(place.lying), count)
        : undefined,
      Promise.all(
        Object.entries(pictures).map(async ([k, url]) => [k, await this.#picture(url, count)] as const),
      ).then((list) => Object.fromEntries(list) as Record<string, Texture>),
      painted(ways, this.#pictures, count),
    ]);
    if (this.#dead) return who.dispose();
    // What runs over its own edge again and again, such as paving.
    for (const k of ["paving", "bricks", "tower", "ring"]) {
      const t = tex[k];
      if (!t) continue;
      t.wrapS = RepeatWrapping;
      if (k !== "ring") t.wrapT = RepeatWrapping;
    }
    this.#held = Object.values(tex);
    this.#data = data;
    this.#place = new PlaceScene(data, parts, tex, small, ways.length > 0);
    this.#ways = new Ways({
      scene: this.#place,
      ways,
      pictures: paints,
      calm,
      share: (to) => this.#shares.get(to) ?? 0,
      over: (make) => {
        this.#doing = make;
        this.#who?.over(make);
      },
    });
    this.#gates = new Gates(data, (to) => this.#ways.has(to));
    this.#signs = signsOf(parts, data.gates);
    if (lies) this.#lying = new Lying(place, data.gates, this.#place, lies);
    this.#place.scene.add(this.#gates.group, this.#ways.group, this.#shadow);
    this.#become(who);
    this.#place.glows.push(this.#gates.group);

    const back = data.gates.findIndex((g) => g.to === from);
    const [x, z, yaw] = data.start;
    const gate = data.gates[back];
    if (gate?.lies) {
      // One steps off it, and looks over it.
      [this.#at.x, this.#at.z] = this.#gates.spot(back, BEFORE + 0.9);
      this.#turn = gate.turn + Math.PI;
      this.#yaw = gate.turn;
    } else if (gate) {
      // Far enough for the camera to be out of it as well, if there is room.
      // What is part of a house has no room behind it.
      const free = [...(this.#ways.has(gate.to) ? [7.2] : []), 4.7, 4.2, 3.6, BEFORE + 0.9].map((d) =>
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
      this.#at.set(x, 0, z);
      this.#yaw = yaw;
      this.#turn = yaw + Math.PI;
    }
    this.#at.y = height(data.walk, this.#at.x, this.#at.z);
    // One comes out of a gate inside its circle's reach: it calls only after one walked away from it.
    this.#gate = this.#gates.at(this.#at.x, this.#at.z);
    this.#pixels = Math.min(devicePixelRatio, qualities[this.#level].pixels);
    this.#fit();
    this.#eye.back = this.#camera.aspect < 1 ? FAR.tall : FAR.wide;
    // Every program of the graphics chip is built now, side by side, also of what is hidden: later each would stop the game.
    await Promise.all(
      [this.#place.scene, ...this.#ways.scenes].map((s) => this.#gl.compileAsync(s, this.#camera)),
    );
    if (this.#dead) return;
    // The first picture takes the longest, so it is drawn before anyone is told that the place is there.
    this.#frame(0);
    if (calm) this.#place.time.value = 0;
    this.#raf = requestAnimationFrame(this.#tick);
    this.#o.onProgress?.(1);
    // First one can walk. What is seen through the gates comes after that.
    setTimeout(() => this.#dead || this.#views(), 600);
    void this.#learn(this.#who);
    // Someone else was chosen while this one was on the way.
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }

  /** What is seen through the gates, those in front of the player first. One picture at a time. */
  async #views() {
    const { x, z } = this.#at;
    const front = ({ x: a, z: b }: { x: number; z: number }) =>
      -((a - x) * Math.sin(this.#turn) + (b - z) * Math.cos(this.#turn));
    for (const { to } of [...this.#data.gates].sort((a, b) => front(a) - front(b))) {
      // Through a closed gate one sees only light.
      if (this.#shown.has(to) || this.#o.closed?.(to) || to === this.#o.place.lying?.to) continue;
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

  /** How much of what comes behind the closed gates is here, from 0 to 1. Those whose place has come open. */
  coming(share: number) {
    if (!this.#raf || this.#dead) return;
    this.#share = share;
    this.#open();
  }
  #open() {
    if (!this.#data.gates.some(({ to }) => !this.#shown.has(to) && !this.#o.closed?.(to))) return;
    void this.#views();
  }

  // ---- Who walks

  #summon(id: string | null | undefined, onBytes?: (n: number) => void) {
    const { from, ...colours } = this.#o.place.people;
    // The ground is painted, and rises on steps and bridges: the shadow is a soft disc that goes along.
    const paint = { inked: false, light: new Vector3(...from), shadow: 0, ...colours };
    return summon(characterById(id), paint, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  #become(who: Player) {
    const old = this.#who as Player | undefined;
    this.#who = who;
    who.onSound = (name) => this.#o.sound.play(name);
    who.group.traverse((o) => {
      // Alone in this layer: a mirror looks only there, and so does the picture over a street that opens.
      o.layers.enable(1);
      if (o instanceof Mesh && o.material instanceof ShaderMaterial && o.material.stencilWrite)
        o.visible = false;
    });
    this.#place.scene.add(who.group);
    who.over(this.#doing);
    old?.group.removeFromParent();
    old?.dispose();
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
  /** Runs by itself to the gate that leads to a place, and through it. False when there is no way. */
  goTo(to: string): boolean {
    const i = this.#data.gates.findIndex((g) => g.to === to);
    const gate = this.#data.gates[i];
    if (!gate || this.#gone) return false;
    const { x, z } = this.#at;
    // Straight into a ring at the end. Before another way through one waits.
    const wait = this.#ways.has(to) ? this.#ways.spot(to) : null;
    const way = wayTo(this.#data.walk, [x, z], wait ?? this.#gates.spot(i));
    if (!way) return false;
    this.#calls = null;
    // Onto what lies on the ground one steps a little further.
    const end: [number, number] = gate.lies ? this.#gates.spot(i, -INTO) : [gate.x, gate.z];
    this.#trip = new OnFoot(to, wait ? way : [...way, end]);
    this.#waits = wait;
    this.#gates.called = i;
    this.#o.onTrip?.(to);
    this.#fetch(to);
    return true;
  }
  /** Stops going by itself. */
  stay() {
    if (!this.#trip && !this.#calls) return;
    this.#trip = null;
    this.#waits = null;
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
  /** Goes into the gate that the player stands at. */
  enter() {
    const gate = this.#data.gates[this.#gate];
    if (!gate || this.#gone) return;
    if (this.#o.closed?.(gate.to)) return;
    if (this.#ways.has(gate.to)) return this.#ways.enter(gate.to);
    this.#gone = true;
    this.#o.sound.play("throw");
    this.#o.onThrough?.(gate.to);
  }

  #tick = (now: number) => {
    if (this.#dead || this.#rests) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const dt = clamp((now - (this.#last || now)) / 1000, 0, 0.05);
    this.#last = now;
    this.meter.frame(now);
    this.#frame(dt);
    if (this.#o.adapt && struggles(this.meter.times)) this.#lighten();
    else if (this.meter.times.length > 2000) this.meter.times.splice(0, 1000);
  };
  #lighten() {
    this.meter.reset();
    if (this.#pixels > FEWEST) {
      this.#pixels = Math.max(FEWEST, this.#pixels * 0.82);
      this.#fit();
      return;
    }
    // The next place opens lighter.
    if (this.#level > 0) saveLevel((this.#level - 1) as Level);
    this.#o.adapt = false;
  }

  #frame(dt: number) {
    const { walk } = this.#data;
    const lead = this.#lead;
    const { x, y } = this.#ways.going ? { x: 0, y: 0 } : this.#stick;
    let much = Math.min(1, Math.hypot(x, y));
    // The power is on its way, or has just arrived: then it is time to go.
    if (this.#calls && this.#gates.called >= 0 && !this.#who.sending && !this.goTo(this.#calls.to))
      this.stay();
    const trip = this.#trip?.next(this.#at.x, this.#at.z, this.#turn, dt) ?? null;
    if (this.#trip && !trip) this.stay();
    if (trip) much = trip.much;
    if (this.#waits && Math.hypot(this.#waits[0] - this.#at.x, this.#waits[1] - this.#at.z) < 0.4) {
      const { to } = this.#trip ?? {};
      this.stay();
      if (to && !this.#o.closed?.(to)) this.#ways.enter(to);
    }
    const before = this.#turn;
    const want = trip
      ? WALK + ((RUN - WALK) * (much - 0.25)) / 0.75
      : much > 0.12 && !this.#gone
        ? much < 0.6
          ? WALK
          : RUN
        : 0;
    this.#speed += (want - this.#speed) * (1 - Math.exp(-dt * 7));
    this.#looked = this.#finger ? 0 : this.#looked + dt;
    if (want) {
      const to = trip ? trip.way : steer(this.#eye, x, -y, this.#yaw);
      this.#turn += clamp(angle(to - this.#turn) * 9, -7, 7) * dt;
      // On a trip the camera comes round behind, slowly, unless someone is looking around.
      if (trip) {
        const off = angle(this.#turn - Math.PI - this.#yaw);
        this.#yaw += clamp(off * 1.5, -1.1, 1.1) * dt * Math.min(1, Math.max(0, this.#looked - 0.8));
      }
    } else {
      this.#eye.held = undefined;
      // It faces what it sends its power to.
      if (this.#who.sending && this.#who.wants !== null)
        this.#turn += angle(this.#who.wants - this.#turn) * (1 - Math.exp(-dt * 8));
    }
    const at = this.#at;
    const old = { x: at.x, z: at.z };
    if (this.#speed > 0.05)
      [at.x, at.z] = stand(
        walk,
        at.x + Math.sin(this.#turn) * this.#speed * dt,
        at.z + Math.cos(this.#turn) * this.#speed * dt,
      );
    if (lead && !want) this.#led(lead, dt);
    this.#hold();
    // Steps and bridges are climbed smoothly.
    if (this.#ways.going) at.y = lead?.y ?? at.y;
    else at.y += (height(walk, at.x, at.z) - at.y) * (1 - Math.exp(-dt * 14));
    // How fast it really went: a wall in the way stops the legs too.
    const quick = Math.hypot(at.x - old.x, at.z - old.z) / (dt || 1);
    const went = dt > 0 ? (lead && !want ? quick : Math.min(this.#speed, quick)) : 0;
    const upright = this.#camera.aspect < 1;
    this.#who.move(
      dt,
      {
        x: at.x,
        y: at.y,
        z: at.z,
        facing: this.#turn,
        speed: went,
        turn: dt > 0 ? (this.#turn - before) / dt : 0,
      },
      { upright },
    );
    this.#shadow.position.set(at.x, at.y + 0.02, at.z);
    this.#feel(dt, much);

    const far = upright ? FAR.tall : FAR.wide;
    follow(walk, this.#eye, at.x, at.y, at.z, this.#yaw, this.#pitch, far, dt);
    const yaw = this.#yaw + this.#eye.aside;
    this.#camera.position.set(...eyeAt(walk, at.x, at.y, at.z, yaw, this.#pitch, this.#eye.back));
    this.#camera.lookAt(
      at.x - Math.sin(yaw) * 2,
      at.y + 2.1 - Math.sin(this.#pitch) * 1.6,
      at.z - Math.cos(yaw) * 2,
    );
    if (!this.#o.calm) this.#place.time.value += dt;
    this.#gates.step(dt, this.#gate, this.#camera.position, this.#o.calm);
    // It draws small pictures of its own, so it comes before the one that is shown.
    if (!this.#calls && !this.#who.sending && this.#speed < 0.05) this.#warm.step(this.#gl, this.#camera);
    this.#through(dt, trip ? 1 : much, upright);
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
  #through(dt: number, much: number, upright: boolean) {
    const ways = this.#ways;
    const { height: pixels } = this.#gl.getDrawingBufferSize(size);
    const { x, z } = this.#at;
    const free = !this.#trip && !this.#calls && !this.#who.sending;
    this.#lead = ways.step(dt, { x, z, turn: this.#turn, much: free ? much : 0, free }, pixels);
    const { light } = ways;
    if (light) this.#place.shine(light.at, light.colour, light.much * 1.15);
    this.#who.beside = light && this.#shone(light);
    const to = ways.at();
    if (to) this.#bring(to);
    if (ways.going && !this.#gone) {
      this.#gone = true;
      this.#o.sound.play("throw");
      this.#o.onGate?.(null);
      // From here on it is drawn once more, over the street that opens.
      this.#shadow.layers.enable(1);
    }
    this.#camera.fov = upright ? 66 : 50;
    ways.camera(this.#camera);
    if (!this.#left) {
      ways.before(this.#gl, this.#place.scene, this.#camera);
      this.#place.draw(this.#gl, this.#camera, [this.#shadow, this.#who.group]);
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
  /** The gate that one is about to run through. */
  #into() {
    const { x, z } = this.#at;
    return this.#data.gates.find((o) => {
      if (this.#ways.has(o.to)) return false;
      const [dx, dz] = [x - o.x, z - o.z];
      const ahead = dx * Math.sin(o.turn) + dz * Math.cos(o.turn);
      const aside = dx * Math.cos(o.turn) - dz * Math.sin(o.turn);
      const to = -(Math.sin(this.#turn) * Math.sin(o.turn) + Math.cos(this.#turn) * Math.cos(o.turn));
      return ahead > (o.lies ? -INTO : 0) && ahead < 0.75 && Math.abs(aside) < 1.1 && to > 0.6;
    });
  }
  /** Nobody runs through a closed gate: the way ends just before it, and so does the run there. */
  #hold() {
    const at = this.#at;
    const g = this.#into();
    if (!g || !this.#o.closed?.(g.to)) return;
    const short = 0.6 - ((at.x - g.x) * Math.sin(g.turn) + (at.z - g.z) * Math.cos(g.turn));
    if (short <= 0) return;
    at.x += Math.sin(g.turn) * short;
    at.z += Math.cos(g.turn) * short;
    this.stay();
  }
  /** The circle one stands in, and the gate one runs into. */
  #feel(dt: number, much: number) {
    const { x, z } = this.#at;
    const to = this.#ways.at();
    const now = this.#ways.going
      ? -1
      : to
        ? this.#data.gates.findIndex((g) => g.to === to)
        : this.#gates.at(x, z);
    if (now !== this.#gate) {
      this.#gate = now;
      if (now >= 0) this.#o.sound.play("tap");
      this.#o.onGate?.(this.#data.gates[now]?.to ?? null);
    }
    const near = this.#data.gates.find(
      (o) => Math.hypot(x - o.x, z - o.z) < BEFORE + 1.2 && this.#o.closed?.(o.to),
    );
    if (near?.to !== this.#waitsAt) {
      this.#waitsAt = near?.to;
      this.#o.onClosed?.(near?.to ?? null);
    }
    const g = this.#into();
    this.#look(dt, much);
    this.#leave(dt, much);
    this.#pushed = g && much > 0.3 ? this.#pushed + dt : 0;
    if (!g || this.#gone) return;
    if (this.#pushed < PUSHED) return;
    this.#gate = this.#data.gates.indexOf(g);
    this.enter();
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

  #finger: { id: number; x: number; y: number; far: number; since: number } | null = null;
  #press = (e: PointerEvent) => {
    this.#o.sound.wake();
    if (this.#finger) return;
    this.#canvas.setPointerCapture(e.pointerId);
    this.#finger = { id: e.pointerId, x: e.clientX, y: e.clientY, far: 0, since: performance.now() };
  };
  #drag = (e: PointerEvent) => {
    const f = this.#finger;
    if (f?.id !== e.pointerId) return;
    this.#yaw -= (e.clientX - f.x) * 0.0052;
    this.#pitch = clamp(this.#pitch + (e.clientY - f.y) * 0.0032, -0.55, 0.4);
    f.far += Math.hypot(e.clientX - f.x, e.clientY - f.y);
    f.x = e.clientX;
    f.y = e.clientY;
  };
  #release = (e: PointerEvent) => {
    const f = this.#finger;
    if (f?.id !== e.pointerId) return;
    this.#finger = null;
    if (e.type !== "pointerup" || f.far > 12 || performance.now() - f.since > 500 || !this.#raf) return;
    const box = this.#canvas.getBoundingClientRect();
    const sign = pointedAt(
      this.#signs,
      this.#data,
      this.#camera,
      [e.clientX - box.left, e.clientY - box.top],
      [box.width, box.height],
    );
    if (sign) void this.#call(sign);
  };
  #fit() {
    const w = this.#canvas.clientWidth;
    const h = this.#canvas.clientHeight;
    if (!w || !h) return;
    this.#gl.setPixelRatio(this.#pixels);
    this.#gl.setSize(w, h, false);
    this.#camera.aspect = w / h;
    this.#camera.fov = w < h ? 66 : 50;
    this.#camera.updateProjectionMatrix();
    // A new size empties the picture, so it is drawn again at once: waiting for the next frame would flash.
    if (this.#raf) this.#frame(0);
  }
  #hide = () => {
    this.meter.rest();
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
    this.#pictures.dispose();
    this.#gates?.dispose();
    this.#ways?.dispose();
    this.#lying?.dispose();
    this.#warm.stop();
    this.#who?.dispose();
    this.#place?.dispose();
    this.#gl.dispose();
    // A phone keeps only a few of these, and frees one by itself only much later.
    this.#gl.forceContextLoss();
  }
}
