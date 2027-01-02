import * as T from "three";
import { build } from "../ahead";
import { characterById, summon } from "../characters";
import { pacer } from "../pace";
import { bytes, unpack } from "../street/load";
import { Meter, struggles } from "../street/meter";
import { Pictures } from "../street/place/place";
import { type Level, qualities, savedLevel, saveLevel } from "../street/quality";
import type { Sound } from "../street/sound";
import arrivals from "../ways/arrivals.json" with { type: "json" };
import { behind } from "../ways/far";
import { Beast, HEADS, type Mind } from "./beast";
import { Boat, LAMP, SEAT } from "./boat";
import { Crew, LETS_GO } from "./crew";
import { Dial } from "./dial";
import { BUMPS, MOORED, Mooring, wayAcross } from "./mooring";
import { air, clamp, first, Halo, INK, LIGHT, mix, NOISE, PEN, Ring, shape, soft } from "./paint";
import { type Berth, berths, HERS, sea as place, REACH, rocks } from "./place";
import { SIZE } from "./sits";
import { skyOf } from "./sky";
import { Spray } from "./spray";
import { basket, buoy, fish, lantern } from "./things";
import { swell, Water, WHIRL } from "./water";

/** The fewest real pixels for each pixel of the page, on a device that is too slow for more. */
const FEWEST = 0.7;
const TURN = Math.PI * 2;
/** How fast one sails by hand, in metres a second, and how fast the boat turns, in radians. */
const [FAST, TURNS] = [3.4, 1.5];
/** How near a berth one has to come to be there, in metres. */
const THERE = 1.7;
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** What one looks at: the boat from behind, all of her heads, or the whirlpool from above. */
export type Look = "behind" | "heads" | "above" | "far";
export interface SeaOptions {
  character?: string | null;
  /** One comes through the secret way: the first picture is the one that it ended with. */
  enters?: boolean;
  /** Less motion. */
  calm: boolean;
  sound: Sound;
  /** Lowers the detail by itself when the phone can't keep up. */
  adapt: boolean;
  onProgress?(share: number): void;
  /** Every moment: the game moves what it knows of. */
  onTick?(dt: number): void;
  /** Somebody took the helm. */
  onHand?(): void;
  /** The boat came into her water while somebody steered it. */
  onHers?(): void;
  /** It is where the whirlpool reaches. */
  onReach?(): void;
  /** Somebody steered it to a berth. */
  onBerth?(i: number): void;
  /** A finger touched one of her heads. */
  onHead?(i: number): void;
  /** A finger goes round the clock on the water: so much of a round further. Null: it let go. */
  onRound?(by: number | null): void;
  /** Another boat lies here, and this is where it leads. */
  leads?: string;
  /** The boat is at the other one now, or isn't any more. */
  onNear?(near: boolean): void;
  /** A finger touched the other boat. */
  onMoored?(): void;
  /** Somebody steered right into the other boat. */
  onInto?(): void;
  /** After each picture: whatever lies over it finds its place. */
  onDrawn?(): void;
  onLost?(): void;
}
interface Move {
  long: number;
  gone: number;
  each(k: number): void;
  done(whole: boolean): void;
  /** It ends when somebody takes the helm. */
  sails: boolean;
}

/**
 * The sea of monsters in 3D: water, a boat with whoever plays in it, Scylla, the whirlpool and its clock. It knows nothing
 * about right and wrong: the game says what happens, and is told where the boat is and what was touched.
 */
export class Sea {
  readonly meter = new Meter();
  readonly #o: SeaOptions;
  readonly #canvas: HTMLCanvasElement;
  readonly #gl: T.WebGLRenderer;
  readonly #scene = new T.Scene();
  readonly #camera = new T.PerspectiveCamera(60, 1, 0.1, 900);
  readonly #bin = new AbortController();
  readonly #pictures = new Pictures(this.#bin.signal);
  readonly #air = air();
  #water!: Water;
  #boat!: Boat;
  #beast!: Beast;
  #dial!: Dial;
  #spray!: Spray;
  #mooring?: Mooring;
  #crew = new Crew(SEAT);
  #fish: { group: T.Group; busy: boolean }[] = [];
  #halo = new Halo("#ffad4d", 1.25, 0.62);
  #ring = new Ring();
  #hidden: T.Object3D[] = [];
  #level: Level = savedLevel();
  #pixels = 1;
  readonly #stick = { x: 0, y: 0 };
  /** Where the boat is, which way it looks, how fast it goes, and how high it was lifted. */
  readonly at = new T.Vector3(berths[0].x, 0, berths[0].z);
  turn: number = berths[0].turn;
  #speed = 0;
  #turning = 0;
  #lift = 0;
  /** It is led now: by a way, by her or by the whirlpool. */
  #led = false;
  /** Somebody steers it. */
  hand = false;
  #was = { hers: false, reach: false, berth: -1 };
  /** Right at the other boat, and on the way to it. */
  #bumps = false;
  #across = false;
  #moves: Move[] = [];
  look: Look = "heads";
  #eye = new T.Vector3();
  #to = new T.Vector3();
  #fov = 60;
  #yaw = 0;
  #raf = 0;
  #last = 0;
  #rests = false;
  #dead = false;
  #shakes = 0;
  readonly #resize: ResizeObserver;

  constructor(canvas: HTMLCanvasElement, o: SeaOptions) {
    this.#canvas = canvas;
    this.#o = o;
    this.#gl = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
    this.#gl.outputColorSpace = T.LinearSRGBColorSpace;
    canvas.addEventListener("webglcontextlost", this.#lost);
    document.addEventListener("visibilitychange", this.#hide);
    this.#resize = new ResizeObserver(() => this.#fit());
    this.#resize.observe(canvas);
  }
  get drawn() {
    const { calls, triangles } = this.#gl.info.render;
    return { calls, triangles };
  }
  /** What each of her heads does now. */
  get minds(): readonly Mind[] {
    return this.#beast.minds;
  }
  get dial() {
    return this.#dial;
  }

  // ---- It is built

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
    const { signal } = this.#bin;
    const all = place.size + 520_000;
    let have = 0;
    const count = (n: number) => {
      have += n;
      this.#o.onProgress?.(Math.min(0.97, have / all));
    };
    const picture = async (url: string) => {
      const t = await this.#pictures.get(url, 2048, count, T.NoColorSpace);
      t.anisotropy = 4;
      return t;
    };
    const { files, pictures: p } = place;
    const { id } = characterById(this.#o.character);
    const [shapes, hull, beast, scales, rock, skin, sky, who] = await Promise.all([
      bytes(files.sea, count, signal),
      bytes(files.boat, count, signal),
      picture(p.beast),
      picture(p.scales),
      picture(p.rock),
      picture(p.boat),
      picture(p.sky),
      this.#summon(id, count),
    ]);
    if (this.#dead) return who.dispose();
    scales.wrapS = scales.wrapT = T.RepeatWrapping;
    rock.wrapS = rock.wrapT = T.MirroredRepeatWrapping;
    const d = unpack(shapes);
    const { nz, lamp } = this.#air;
    this.#water = new Water(this.#air, rocks);
    this.#beast = new Beast(d as never, { beast, scales }, this.#air);
    this.#boat = new Boat(hull, skin, { head: `${NOISE}${LIGHT}`, uniforms: { nz, lamp } }, this.#air.time);
    this.#dial = new Dial(this.#air);
    this.#spray = new Spray(WHIRL.x, WHIRL.z, this.#air);
    const light = lantern(this.#air).group;
    light.position.set(...LAMP);
    this.#halo.mesh.position.set(...LAMP);
    const fishes = basket(this.#air).group;
    fishes.position.set(0.16, -0.1, 0.35);
    this.#boat.group.add(light, this.#halo.mesh, fishes, this.#crew.group);
    const stones = this.#rocks(d, rock);
    this.#hidden = [this.#ring.mesh, stones.ink, ...this.#beast.inks, this.#dial.mesh, ...this.#spray.all];
    this.#scene.add(
      skyOf(sky),
      stones.mesh,
      stones.ink,
      this.#beast.group,
      this.#ring.mesh,
      this.#water.mesh,
      this.#boat.group,
      this.#dial.mesh,
      ...this.#spray.all,
      ...this.#glow(),
    );
    if (this.#o.leads) {
      this.#mooring = new Mooring(this.#o.leads, hull, skin, this.#air);
      this.#water.lies.value.set(MOORED.x, MOORED.z, MOORED.turn, 1);
      this.#hidden.push(...this.#mooring.inks);
      this.#scene.add(this.#mooring.group);
    }
    this.#buoys = berths.map((b) => {
      const g = buoy(this.#air).group;
      g.scale.setScalar(0.8);
      const [x, z] = beside(b);
      g.position.set(x, 0, z);
      this.#scene.add(g);
      return g;
    });
    this.#fish = Array.from({ length: 3 }, () => {
      const { group } = fish(this.#air);
      group.visible = false;
      this.#scene.add(group);
      return { group, busy: false };
    });
    this.#crew.become(who);
    who.onSound = (name) => this.#o.sound.play(name);
    this.#pixels = Math.min(devicePixelRatio, qualities[this.#level].pixels);
    this.#fit();
    this.#cameraNow();
    if (this.#o.enters) this.#enters();
    // Every program of the graphics chip is built now, also of what is hidden: later each would stop the game.
    await this.#gl.compileAsync(this.#scene, this.#camera);
    if (this.#dead) return;
    this.#frame(0, true);
    this.#raf = requestAnimationFrame(this.#tick);
    const c = this.#canvas;
    c.addEventListener("pointerdown", this.#press);
    c.addEventListener("pointermove", this.#drag);
    c.addEventListener("pointerup", this.#release);
    c.addEventListener("pointercancel", this.#release);
    // The tests touch by it, on every screen.
    Object.assign(c, {
      heads: () => this.#beast.noses.map((n) => this.seen(n)),
      down: () => this.minds.findIndex((m) => m.down > 0),
      clock: (k: number) => this.seen(at2(k, (5.1 + 6.5) / 2)),
      moored: () => this.#mooring && this.seen(this.#mooring.touched(0, v)),
      boat: () => ({ x: this.at.x, z: this.at.z, turn: this.turn, hand: this.hand, led: this.#led }),
    });
    this.#o.onProgress?.(1);
    if (characterById(this.#o.character).id !== id) void this.wear(this.#o.character);
  }
  #buoys: T.Group[] = [];
  #summon(id: string | null | undefined, onBytes?: (n: number) => void) {
    const { from, ...colours } = place.people;
    const paint = { inked: false, light: new T.Vector3(...from), shadow: 0, ...colours };
    return summon(characterById(id), paint, () => this.#o.calm, this.#bin.signal, onBytes);
  }
  /** Somebody else is in the boat from now on. */
  async wear(id: string | null | undefined) {
    this.#o.character = id;
    const who = await this.#summon(id).catch(() => null);
    if (!who) return;
    if (this.#dead || this.#o.character !== id) return who.dispose();
    await this.#gl.compileAsync(who.group, this.#camera, this.#scene);
    if (this.#dead) return who.dispose();
    who.onSound = (name) => this.#o.sound.play(name);
    this.#crew.become(who);
  }
  #rocks(d: Record<string, unknown>, skin: T.Texture) {
    const r = d as {
      rockPos: Int16Array;
      rockNormal: Int8Array;
      rockColor: Uint8Array;
      rockIndex: Uint16Array;
      rockScale: number;
      rockMove: [number, number, number];
    };
    const g = shape({ pos: r.rockPos, normal: r.rockNormal, color: r.rockColor, index: r.rockIndex });
    const uniforms = {
      ...this.#air,
      skin: { value: skin },
      size: { value: new T.Vector4(...r.rockMove, r.rockScale) },
    };
    const mesh = new T.Mesh(
      g,
      new T.ShaderMaterial({
        uniforms,
        vertexShader:
          "attribute vec4 paint;uniform vec4 size;varying vec3 vN,vP;varying vec2 vC;void main(){vP=position*size.w+size.xyz;vN=normal;vC=paint.xy;gl_Position=projectionMatrix*viewMatrix*vec4(vP,1.);}",
        fragmentShader: `uniform sampler2D skin;uniform float low;varying vec3 vN,vP;varying vec2 vC;${NOISE}${LIGHT}
void main(){if(vP.y<low)discard;vec3 n=normalize(vN),a=pow(abs(n),vec3(3.));a/=a.x+a.y+a.z;vec2 K=vec2(.085,.34);vec3 t=texture2D(skin,vP.zy*K).rgb*a.x+texture2D(skin,vP.xz*vec2(.1,.5)).rgb*a.y+texture2D(skin,vP.xy*K).rgb*a.z;
 vec3 c=t*vC.x*vec3(1.22,1.16,1.26);c=mix(c,c*vec3(.35,.45,.55),smoothstep(1.5,.2,vP.y+vn(vP.xz)*.8));c=mix(c,vec3(.30,.38,.24)*(.6+t.g),smoothstep(.55,.9,n.y)*smoothstep(3.,6.,vP.y)*.55*step(.5,vC.x));gl_FragColor=vec4(mist(lit(c,n,vP,0.,0.),vP),1.);}`,
      }),
    );
    const ink = new T.Mesh(
      first(g, Number.POSITIVE_INFINITY),
      new T.ShaderMaterial({
        side: T.BackSide,
        uniforms,
        vertexShader: `uniform vec4 size;${PEN}void main(){vec3 p=position*size.w+size.xyz;gl_Position=projectionMatrix*pen(viewMatrix*vec4(p,1.),mat3(viewMatrix)*normal,p,.0021);}`,
        fragmentShader: `void main(){gl_FragColor=${INK};}`,
      }),
    );
    for (const m of [mesh, ink]) m.frustumCulled = false;
    return { mesh, ink };
  }
  /** The mountain of the forge glows, far ahead. */
  #glow() {
    const [wide, core] = [new Halo("#ff6b1f", 9, 0.9), new Halo("#ffbf59", 3, 1)];
    wide.mesh.position.set(12, 17, -119);
    core.mesh.position.set(12, 16, -119);
    return [wide.mesh, core.mesh];
  }

  // ---- What the game asks for. Each of them ends when it was seen, and says whether it was seen to its end

  /** At once: the boat is tied here. */
  put(i: number) {
    this.halt();
    const b = berths[i] as Berth;
    this.at.set(b.x, 0, b.z);
    this.turn = b.turn;
    this.#speed = 0;
    this.hand = false;
    this.#was = { hers: this.hers, reach: this.reach, berth: i };
    this.#cameraNow();
  }
  /** Sails along a way by itself, in so many seconds. False: somebody took the helm. */
  async sail(way: readonly (readonly [number, number])[], long: number) {
    const from = this.at.clone();
    const points = way.map(([x, z]) => new T.Vector3(x, 0, z));
    if (points[0] && points[0].distanceTo(from) > 0.6) points.unshift(from);
    const line = new T.CatmullRomCurve3(points, false, "centripetal");
    const was = this.turn;
    this.hand = false;
    const to = new T.Vector3();
    const whole = line.getLength();
    return this.#move(
      long,
      (k) => {
        // It picks up speed at once, and loses it at the end.
        const e = glide(k);
        line.getPointAt(e, this.at);
        line.getTangentAt(Math.min(1, e + 0.02), to);
        const goal = Math.atan2(-to.x, -to.z);
        const a = angle(goal - this.turn);
        this.#turning = mix(this.#turning, clamp(a * 2, -1, 1), 0.1);
        this.turn = k < 0.18 ? was + angle(goal - was) * soft(0, 0.18, k) : this.turn + a * 0.2;
        this.#speed = ((glide(Math.min(1, k + 0.01)) - glide(Math.max(0, k - 0.01))) / 0.02) * (whole / long);
      },
      true,
    );
  }
  /** To a berth, from wherever it is. */
  async goTo(i: number, long?: number) {
    const b = berths[i] as Berth;
    const far = Math.hypot(b.x - this.at.x, b.z - this.at.z);
    if (far > 0.05) {
      const back = { x: this.at.x - Math.sin(this.turn) * 1.2, z: this.at.z - Math.cos(this.turn) * 1.2 };
      const whole = await this.sail(
        far > 3
          ? [
              [this.at.x, this.at.z],
              [mix(this.at.x, back.x, 0.6), mix(this.at.z, back.z, 0.6)],
              [b.x, b.z],
            ]
          : [
              [this.at.x, this.at.z],
              [b.x, b.z],
            ],
        long ?? Math.max(1.2, far / 2.6),
      );
      if (!whole) return false;
    }
    const was = this.turn;
    this.#speed = 0;
    return this.#move(
      0.7,
      (k) => {
        this.turn = was + angle(b.turn - was) * soft(0, 1, k);
      },
      true,
    );
  }
  /** To the other boat, from wherever it is, and never through the whirlpool. False: somebody took the helm. */
  async across() {
    const to = wayAcross(this.at);
    const long = to.reduce((sum, [x, z], i) => {
      const [a, b] = to[i - 1] ?? [x, z];
      return sum + Math.hypot(x - a, z - b);
    }, 0);
    this.#across = true;
    const whole = long < 1.4 || (await this.sail(to, Math.max(1.4, long / 3)));
    this.#across = false;
    if (whole) this.hand = true;
    return whole;
  }
  /** Where the name of the other boat stands in the picture. Null: it isn't seen. */
  get foot() {
    const m = this.#mooring;
    return m ? this.seen(m.foot(this.#camera.position, v)) : null;
  }
  /** Throws a fish to one of her heads. It flies for so long. `hit`: she is there when it comes. */
  async feed(i: number, long: number, hit: boolean) {
    const it = this.#fish.find((f) => !f.busy);
    if (!it) return;
    it.busy = true;
    this.#crew.throws();
    this.#o.sound.play("throw");
    await this.#move(LETS_GO, () => {});
    const from = this.#crew.hand(new T.Vector3());
    const to = new T.Vector3();
    const fly = Math.max(0.2, long - LETS_GO);
    it.group.visible = true;
    await this.#move(fly, (k) => {
      this.#beast.reach(i, this.at, to);
      to.z += 1.1;
      if (!hit) to.y = Math.max(0, to.y * (1 - k * k));
      it.group.position.lerpVectors(from, to, k);
      it.group.position.y += Math.sin(k * Math.PI) * 2.1;
      it.group.rotation.set(k * 9, -0.6, 0.6 - k * 1.6);
      it.group.scale.setScalar(1.75);
    });
    it.group.visible = false;
    it.busy = false;
    if (hit) {
      const mind = this.#beast.minds[i] as Mind;
      this.#o.sound.play("hit");
      void this.#move(0.7, (k) => {
        mind.snap = Math.sin(Math.min(1, k * 1.6) * Math.PI) ** 0.6;
        if (k >= 1) mind.snap = 0;
      });
    } else {
      this.#spray.splash(to.x, 0, to.z, 1);
      this.#o.sound.play("pour");
    }
  }
  /** One of her heads takes the boat by its mast, as a dog brings a stick, and puts it down at a berth. */
  async carry(i: number, head: number) {
    const b = berths[i] as Berth;
    const from = this.at.clone();
    const was = this.turn;
    const hold = { head, at: new T.Vector3(), much: 0 };
    this.hand = false;
    this.#beast.holds = hold;
    const mind = this.#beast.minds[head] as Mind;
    const top = () => hold.at.copy(this.#boat.group.localToWorld(v.set(0, 3.35, -0.95)));
    this.#led = true;
    await this.#move(0.8, (k) => {
      mind.down = 1;
      top();
      hold.much = soft(0, 1, k);
      this.#shakes = k;
    });
    this.#o.sound.play("thud");
    await this.#move(3, (k) => {
      const e = soft(0.06, 0.94, k);
      this.at.lerpVectors(from, v2.set(b.x, 0, b.z), e);
      this.turn = was + angle(b.turn - was) * e;
      this.#lift = 1.5 * soft(0, 0.2, k) * (1 - soft(0.82, 1, k));
      this.#shakes = Math.sin(k * 26) * 0.5;
      top();
    });
    this.#spray.splash(this.at.x, 0, this.at.z, 1.4);
    this.#o.sound.play("pour");
    await this.#move(0.7, (k) => {
      hold.much = 1 - soft(0, 1, k);
    });
    this.#beast.holds = null;
    this.#led = false;
    this.#shakes = 0;
    this.#was = { hers: this.hers, reach: this.reach, berth: i };
  }
  /** The whirlpool takes the boat round and round, and spits it back to a berth. */
  async spin(i: number) {
    const b = berths[i] as Berth;
    const a0 = Math.atan2(this.at.x - WHIRL.x, this.at.z - WHIRL.z);
    const r0 = Math.hypot(this.at.x - WHIRL.x, this.at.z - WHIRL.z);
    const was = this.turn;
    this.hand = false;
    this.#led = true;
    this.#o.sound.play("wind");
    await this.#move(3, (k) => {
      const a = a0 - TURN * 2.1 * k * (0.5 + 0.5 * k);
      const r = mix(r0, 1.5, soft(0, 1, k));
      this.at.set(WHIRL.x + Math.sin(a) * r, 0, WHIRL.z + Math.cos(a) * r);
      this.turn = was - (TURN * 2.1 * k * (0.5 + 0.5 * k) + 5 * k * k);
      this.#lift = -2.1 * soft(0.2, 1, k);
      this.#shakes = 0.6 * k;
      this.#speed = 3;
    });
    const from = this.at.clone();
    const turned = this.turn;
    this.#spray.splash(WHIRL.x, 0, WHIRL.z, 2.4);
    this.#o.sound.play("pour");
    await this.#move(1.7, (k) => {
      this.at.lerpVectors(from, v2.set(b.x, 0, b.z), soft(0, 1, k) * 0.35 + k * 0.65);
      this.turn = turned + angle(b.turn - turned) * soft(0, 1, k);
      this.#lift = mix(-2.1, 0, Math.min(1, k * 4)) + Math.sin(k * Math.PI) * 3.4;
      this.#shakes = Math.sin(k * 22) * 0.7 * (1 - k);
    });
    this.#spray.splash(this.at.x, 0, this.at.z, 1.5);
    this.#o.sound.play("thud");
    this.#led = false;
    this.#speed = 0;
    this.#was = { hers: this.hers, reach: this.reach, berth: i };
  }
  /** She has had enough: all heads go back into the cave. */
  async home() {
    await this.#move(2.6, (k) => {
      this.#beast.away = soft(0.1, 1, k);
    });
  }
  /** At once: she is out, or in her cave. */
  set away(k: number) {
    this.#beast.away = k;
  }
  /** Whoever plays is glad. */
  async cheer() {
    this.#o.sound.play("right");
    await this.#move(2.4, (k) => {
      this.#crew.glad = soft(0, 0.25, k) * (1 - soft(0.8, 1, k));
    });
  }
  /** What the whirlpool does now: how much it swallows, and how much it blows. */
  breath(pull: number, blow: number) {
    this.#water.pull.value = pull;
    this.#water.blow.value = blow;
    this.#spray.blow = blow;
  }
  /** How clearly the line around her water is seen, and the one around what the whirlpool reaches. */
  rings(hers: number, reach: number) {
    const [a, b] = this.#water.rings.value as [T.Vector4, T.Vector4];
    a.set(HERS.x, HERS.z, HERS.r, hers);
    b.set(WHIRL.x, WHIRL.z, REACH, reach);
  }
  /** Everything that was being shown is over. */
  halt() {
    const all = this.#moves;
    this.#moves = [];
    for (const m of all) m.done(false);
    for (const f of this.#fish) {
      f.busy = false;
      f.group.visible = false;
    }
    if (this.#beast) {
      this.#beast.holds = null;
      for (const m of this.#beast.minds) m.snap = 0;
    }
    this.#crew.glad = 0;
    this.#led = false;
    this.#lift = this.#shakes = 0;
  }
  get hers() {
    return Math.hypot(this.at.x - HERS.x, this.at.z - HERS.z) < HERS.r;
  }
  get reach() {
    return Math.hypot(this.at.x - WHIRL.x, this.at.z - WHIRL.z) < REACH;
  }
  /** Nobody can steer now: she has the boat, or the whirlpool does. */
  get led() {
    return this.#led;
  }

  #move(long: number, each: (k: number) => void, sails = false): Promise<boolean> {
    // It sails one way at a time.
    const before = sails ? this.#moves.filter((m) => m.sails) : [];
    this.#moves = this.#moves.filter((m) => !before.includes(m));
    for (const m of before) m.done(false);
    return new Promise((done) => {
      this.#moves.push({ long, gone: 0, each, done, sails });
    });
  }

  // ---- The helm

  /** From the stick: -1 to 1 to the right, and ahead. */
  steer(x: number, y: number) {
    this.#stick.x = x;
    this.#stick.y = y;
    if (this.hand || this.#led || Math.hypot(x, y) < 0.15) return;
    this.hand = true;
    const sails = this.#moves.filter((m) => m.sails);
    this.#moves = this.#moves.filter((m) => !m.sails);
    for (const m of sails) m.done(false);
    this.#o.onHand?.();
  }
  #steers(dt: number) {
    const { x, y } = this.#stick;
    const much = Math.min(1, Math.hypot(x, y));
    const before = this.at.clone();
    // Where the finger points, seen from behind the boat.
    const goal = this.#yaw - Math.atan2(x, y);
    const off = angle(goal - this.turn);
    const turns = much > 0.1 ? clamp(off * 2.2, -1, 1) * Math.max(0.35, much) : 0;
    this.#turning += (turns - this.#turning) * (1 - Math.exp(-dt * 3.5));
    this.turn += this.#turning * TURNS * dt;
    const go = much > 0.1 ? much * FAST * (0.35 + 0.65 * Math.max(0, Math.cos(off))) : 0;
    this.#speed += (go - this.#speed) * (1 - Math.exp(-dt * 1.4));
    this.at.x -= Math.sin(this.turn) * this.#speed * dt;
    this.at.z -= Math.cos(this.turn) * this.#speed * dt;
    for (const [a, b, r] of rocks) {
      const [dx, dz] = [this.at.x - a, this.at.z - b];
      const d = Math.hypot(dx, dz);
      const least = r + 1.5;
      if (d >= least || d === 0) continue;
      this.at.x = a + (dx / d) * least;
      this.at.z = b + (dz / d) * least;
    }
    if (this.#mooring) {
      const [dx, dz] = [this.at.x - MOORED.x, this.at.z - MOORED.z];
      const d = Math.hypot(dx, dz) || 1;
      const into = d < BUMPS;
      // Whoever goes on into it goes along. Whoever only came too near is let go again.
      if (into && !this.#bumps && this.#speed > 0.8) this.#o.onInto?.();
      this.#bumps = into || (this.#bumps && d < BUMPS + 1);
      if (into) {
        this.at.x = MOORED.x + (dx / d) * BUMPS;
        this.at.z = MOORED.z + (dz / d) * BUMPS;
      }
    }
    // Where this sea ends, the water brings one back.
    this.at.x = clamp(this.at.x, -18, 11.5);
    this.at.z = clamp(this.at.z, -44, 7);
    // While it swallows it pulls from further away than it holds.
    const pull = this.#water.pull.value;
    const d = Math.hypot(this.at.x - WHIRL.x, this.at.z - WHIRL.z);
    if (pull > 0.5 && d < REACH + 2) {
      this.at.x += ((WHIRL.x - this.at.x) / d) * 0.7 * dt;
      this.at.z += ((WHIRL.z - this.at.z) / d) * 0.7 * dt;
    }
    const was = this.#was;
    const { hers, reach } = this;
    if (hers) this.#o.onHers?.();
    if (reach) this.#o.onReach?.();
    const near = berths.findIndex((b) => Math.hypot(b.x - this.at.x, b.z - this.at.z) < THERE);
    if (near >= 0 && near !== was.berth) this.#o.onBerth?.(near);
    this.#was = { hers, reach, berth: near };
    if (before.distanceTo(this.at) > 3) this.#speed = 0;
  }

  // ---- Fingers

  #finger: { id: number; x: number; y: number; k: number | null; far: number } | null = null;
  /** Where on the water a point of the page is. */
  #ground(x: number, y: number, high = 0) {
    const box = this.#canvas.getBoundingClientRect();
    ray.setFromCamera(
      p2.set(((x - box.left) / box.width) * 2 - 1, 1 - ((y - box.top) / box.height) * 2),
      this.#camera,
    );
    const { origin, direction } = ray.ray;
    const k = (high - origin.y) / direction.y;
    return k > 0 ? { x: origin.x + direction.x * k, z: origin.z + direction.z * k } : null;
  }
  #round(e: PointerEvent) {
    const g = this.#ground(e.clientX, e.clientY, this.#dial.mesh.position.y);
    return g && Dial.at(g.x, g.z);
  }
  #press = (e: PointerEvent) => {
    if (this.#finger) return;
    const on = this.#dial.mesh.visible ? this.#round(e) : null;
    const k = on && on.r > 2 && on.r < 9.5 ? on.k : null;
    this.#finger = { id: e.pointerId, x: e.clientX, y: e.clientY, k, far: 0 };
    this.#canvas.setPointerCapture?.(e.pointerId);
  };
  #drag = (e: PointerEvent) => {
    const f = this.#finger;
    if (!f || f.id !== e.pointerId) return;
    f.far = Math.max(f.far, Math.hypot(e.clientX - f.x, e.clientY - f.y));
    if (f.k === null) return;
    const on = this.#round(e);
    if (!on || on.r < 1) return;
    const by = ((on.k - f.k + 1.5) % 1) - 0.5;
    f.k = on.k;
    this.#o.onRound?.(by);
  };
  #release = (e: PointerEvent) => {
    const f = this.#finger;
    if (!f || f.id !== e.pointerId) return;
    this.#finger = null;
    if (f.k !== null) this.#o.onRound?.(null);
    if (e.type === "pointercancel" || f.far > 14) return;
    // The head that is nearest to the finger.
    let best = -1;
    let least = 64;
    const box = this.#canvas.getBoundingClientRect();
    for (let i = 0; i < HEADS; i++)
      for (const p of [this.#beast.heads[i], this.#beast.noses[i]]) {
        const s = p && this.seen(p);
        const far = s ? Math.hypot(s.x - (e.clientX - box.left), s.y - (e.clientY - box.top)) : 999;
        if (far < least) [best, least] = [i, far];
      }
    if (best >= 0) return this.#o.onHead?.(best);
    const m = this.#mooring;
    const on = (s: { x: number; y: number } | null) =>
      s && Math.hypot(s.x - (e.clientX - box.left), s.y - (e.clientY - box.top)) < 52;
    if (m && [0, 1, 2].some((i) => on(this.seen(m.touched(i, v))))) this.#o.onMoored?.();
  };
  /** Where something is in the picture, in pixels of the page. Null: behind the camera. */
  seen(p: T.Vector3): { x: number; y: number } | null {
    v3.copy(p).project(this.#camera);
    if (v3.z > 1) return null;
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    return { x: (v3.x * 0.5 + 0.5) * w, y: (0.5 - v3.y * 0.5) * h };
  }
  /** Where one of her heads is, above its eyes. */
  head(i: number, out: T.Vector3) {
    return out.copy(this.#beast.heads[i] as T.Vector3);
  }

  // ---- Every moment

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
  /** Everything on the water waits, while something is explained. One still looks at it. */
  still = false;
  #steps = pacer();
  #tick = (now: number) => {
    if (this.#dead || this.#rests) return;
    this.#raf = requestAnimationFrame(this.#tick);
    const gone = (now - (this.#last || now)) / 1000;
    this.#last = now;
    this.meter.frame(now);
    this.#steps(gone, (dt, drawn) => {
      if (!this.#dead && !this.#rests) this.#frame(dt, drawn);
    });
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
  #frame(dt: number, drawn: boolean) {
    const { calm } = this.#o;
    if (!this.still) this.#live(dt, calm);
    this.#follow(dt, calm);
    if (!drawn) return;
    if (this.#mooring) {
      // Nothing of it is drawn while it is far outside of the picture.
      const at = this.#mooring.touched(1, v).project(this.#camera);
      this.#mooring.group.visible = at.z < 1 && Math.abs(at.x) < 2 && Math.abs(at.y) < 2;
    }
    this.#water.mirror(this.#gl, this.#scene, this.#camera, this.#hidden);
    this.#gl.render(this.#scene, this.#camera);
    this.#o.onDrawn?.();
  }
  #live(dt: number, calm: boolean) {
    const { time, lamp } = this.#air;
    if (!calm) time.value += dt;
    this.#o.onTick?.(dt);
    for (const m of [...this.#moves]) {
      if (!this.#moves.includes(m)) continue;
      m.gone += dt;
      const k = calm ? 1 : Math.min(1, m.gone / m.long);
      m.each(k);
      // Less motion: one sees how it ends, and has time to look.
      if (m.gone < (calm ? Math.min(0.9, m.long) : m.long)) continue;
      this.#moves.splice(this.#moves.indexOf(m), 1);
      m.done(true);
    }
    if (this.hand && !this.#led) this.#steers(dt);
    else if (!this.#moves.some((m) => m.sails)) {
      this.#speed *= Math.exp(-dt * 2);
      this.#turning *= Math.exp(-dt * 2);
    }
    const t = time.value;
    const { x, z } = this.at;
    const high = swell(x, z, t);
    const [fx, fz] = [-Math.sin(this.turn), -Math.cos(this.turn)];
    const bow = swell(x + fx * 2, z + fz * 2, t);
    const stern = swell(x - fx * 2, z - fz * 2, t);
    const right = swell(x - fz * 0.8, z + fx * 0.8, t);
    const left = swell(x + fz * 0.8, z - fx * 0.8, t);
    const g = this.#boat.group;
    const goal = (bow + stern + high) / 3 - 0.05 + this.#lift;
    g.position.set(
      x,
      this.#lift ? goal : g.position.y + (goal - g.position.y) * Math.min(1, dt * 6 + (dt ? 0 : 1)),
      z,
    );
    const roll =
      clamp((left - right) * 0.35, -0.12, 0.12) - 0.07 + this.#turning * 0.13 + this.#shakes * 0.22;
    const pitch = clamp((bow - stern) * 0.2, -0.13, 0.13) + clamp(this.#lift, -1, 1) * 0.06;
    const soften = calm || !dt ? 1 : 1 - Math.exp(-dt * 7);
    g.rotation.order = "YXZ";
    g.rotation.set(mix(g.rotation.x, pitch, soften), this.turn, mix(g.rotation.z, roll, soften));
    g.updateMatrixWorld(true);
    lamp.value.copy(g.localToWorld(v.set(...LAMP)));
    this.#halo.much = 0.55 + (calm ? 0 : 0.08 * Math.sin(t * 9) * Math.sin(t * 3.7));
    this.#boat.shake.value = 0.03 + 0.05 * clamp(this.#speed / 3);
    this.#water.boat.value.set(x, z, this.turn, Math.abs(this.#lift) > 0.2 ? -1 : clamp(this.#speed / 3));
    const c = this.#crew;
    c.lean = clamp(-g.rotation.z * 5, -1, 1);
    c.helm = this.#turning;
    c.step(dt, this.#turning);
    c.lit(lamp.value, 0.5);
    this.#beast.step(dt, this.at, calm);
    const m = this.#mooring;
    if (m) {
      const was = m.near;
      // The boat may also only sail past it on its way.
      const open = !this.#led && (this.hand || this.#across);
      m.step(dt, t, this.at, open, this.#across, calm);
      if (m.near !== was) this.#o.onNear?.(m.near);
    }
    const marked = this.minds.findIndex((m) => m.marked > 0);
    const [head, nose] = [this.#beast.heads[marked], this.#beast.noses[marked]];
    this.#ring.step(head && nose ? v.copy(head).lerp(nose, 0.42) : null, this.#beast.big(marked) * 1.12, dt);
    const { pull, blow, spun } = this.#water;
    if (!calm) spun.value = (spun.value + dt * (0.35 + 1.9 * pull.value - 0.5 * blow.value)) % (TURN * 100);
    this.#spray.step(calm ? 0 : dt, t, this.#high);
    berths.forEach((b, i) => {
      const [bx, bz] = beside(b);
      const o = this.#buoys[i] as T.Group;
      o.position.y = swell(bx, bz, t) - 0.02;
      o.rotation.set(
        calm ? 0 : 0.09 * Math.sin(t * 1.3 + i),
        0,
        calm ? 0.05 : 0.1 * Math.sin(t * 1.1 + i * 2),
      );
    });
  }

  // ---- Where one looks from

  /** Where the camera wants to be now, and what it looks at. */
  #wants(eye: T.Vector3, to: T.Vector3): number {
    const tall = this.#camera.aspect < 1;
    const { x, z } = this.at;
    const s = Math.sin(this.#yaw);
    const c = Math.cos(this.#yaw);
    /** So far to the right, up, and back from the boat, as one sees it. */
    const from = (o: T.Vector3, a: number, h: number, b: number) =>
      o.set(x + a * c + b * s, h, z - a * s + b * c);
    switch (this.look) {
      case "above":
        if (tall) {
          eye.set(WHIRL.x - 0.6, 26, WHIRL.z + 12.5);
          // A little lower than the middle: what explains something stands above it.
          to.set(WHIRL.x - 0.6, 0, WHIRL.z - 1);
          return 63;
        }
        eye.set(WHIRL.x - 1, 20, WHIRL.z + 14);
        to.set(WHIRL.x - 1, 0, WHIRL.z + 2);
        return 49;
      case "heads":
        if (tall) {
          // The hull stays clear of the stick and the button.
          from(eye, 0.05, 5.3, 10.2);
          from(to, -1.2, 2.6, -6.4);
          return 60;
        }
        from(eye, 0.3, 4.5, 11);
        from(to, -0.9, 2.5, -6.6);
        return 44;
      case "far":
        from(eye, tall ? 0.5 : 2.4, 3.1, 8.6);
        from(to, tall ? 0.2 : 0.6, 3.4, -12);
        return tall ? 58 : 42;
      default:
        from(eye, 0, 4.7, 8.6);
        from(to, 0, 2.1, -5);
        return tall ? 62 : 46;
    }
  }
  #cameraNow() {
    this.#yaw = this.turn * 0.6;
    this.#fov = this.#wants(this.#eye, this.#to);
    this.#places();
  }
  /** Seen from where the way through ends (ways/boat.ts), and from there the camera goes up slowly. */
  #enters() {
    const { high, back, tilt } = behind(arrivals.sea, this.#camera.aspect < 1);
    const [s, c] = [Math.sin(this.turn), Math.cos(this.turn)];
    const { x, z } = this.at;
    this.#eye.set(x + back * SIZE * s, high * SIZE, z + back * SIZE * c);
    this.#to.set(
      this.#eye.x - 20 * Math.cos(tilt) * s,
      this.#eye.y - 20 * Math.sin(tilt),
      this.#eye.z - 20 * Math.cos(tilt) * c,
    );
    this.#fov = this.#camera.aspect < 1 ? 66 : 50;
    this.#slow = 1;
    this.#places();
  }
  /** From 1, one has only just come in, to 0. */
  #slow = 0;
  #follow(dt: number, calm: boolean) {
    // Behind whoever steers, it comes round slowly.
    const goal =
      this.look === "behind" && !this.#led ? this.turn : this.look === "behind" ? this.#yaw : this.turn * 0.6;
    this.#yaw += angle(goal - this.#yaw) * (1 - Math.exp(-dt * (this.hand ? 1.1 : 0.9)));
    const fov = this.#wants(v, v2);
    // It never stands inside a rock.
    if (this.look !== "above")
      for (const [a, b, r] of rocks) {
        const d = Math.hypot(v.x - a, v.z - b);
        const least = r + 2.2;
        if (d >= least || !d) continue;
        v.x = a + ((v.x - a) / d) * least;
        v.z = b + ((v.z - b) / d) * least;
      }
    this.#slow = Math.max(0, this.#slow - dt / 3.5);
    const k = calm ? 1 : 1 - Math.exp(-dt * 2.1 * (1 - this.#slow));
    this.#eye.lerp(v, k);
    this.#to.lerp(v2, k);
    this.#fov += (fov - this.#fov) * k;
    this.#places();
  }
  #places() {
    this.#camera.position.copy(this.#eye);
    this.#camera.lookAt(this.#to);
    if (this.#camera.fov !== this.#fov) {
      this.#camera.fov = this.#fov;
      this.#camera.updateProjectionMatrix();
    }
    this.#camera.updateMatrixWorld(true);
  }
  #high = 800;
  #fit() {
    const { clientWidth: w, clientHeight: h } = this.#canvas;
    if (!w || !h || this.#dead) return;
    const tall = this.#camera.aspect < 1;
    this.#gl.setPixelRatio(this.#pixels);
    this.#gl.setSize(w, h, false);
    this.#camera.aspect = w / h;
    this.#camera.updateProjectionMatrix();
    this.#high = h * this.#pixels;
    if (!this.#water) return;
    this.#water.fit(w * this.#pixels, h * this.#pixels);
    if (tall !== w < h) this.#cameraNow();
  }
  #hide = () => {
    this.meter.rest();
    this.#last = 0;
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
    cancelAnimationFrame(this.#raf);
    this.#bin.abort();
    this.#resize.disconnect();
    document.removeEventListener("visibilitychange", this.#hide);
    const c = this.#canvas;
    c.removeEventListener("webglcontextlost", this.#lost);
    c.removeEventListener("pointerdown", this.#press);
    c.removeEventListener("pointermove", this.#drag);
    c.removeEventListener("pointerup", this.#release);
    c.removeEventListener("pointercancel", this.#release);
    for (const m of this.#moves) m.done(false);
    this.#moves = [];
    this.#crew.dispose();
    this.#beast?.dispose();
    this.#water?.dispose();
    this.#mooring?.dispose();
    this.#scene.traverse((o) => {
      if (!(o instanceof T.Mesh || o instanceof T.Points)) return;
      o.geometry.dispose();
      for (const m of [o.material].flat()) m.dispose();
    });
    this.#air.nz.value.dispose();
    this.#pictures.dispose();
    this.#gl.dispose();
    this.#gl.forceContextLoss();
  }
}
/** The buoy of a berth is at the right side of the boat, a little ahead. */
const beside = (b: Berth): [number, number] => {
  const [a, f] = [1.15, 1.9];
  return [
    b.x + Math.cos(b.turn) * a - Math.sin(b.turn) * f,
    b.z - Math.sin(b.turn) * a - Math.cos(b.turn) * f,
  ];
};
const at2 = (k: number, r: number) =>
  new T.Vector3(WHIRL.x + Math.sin(k * TURN) * r, 0.62, WHIRL.z - Math.cos(k * TURN) * r);
/** From standing to sailing and back to standing: the middle of it is even. */
const glide = (k: number) => {
  const a = 0.16;
  const top = 1 / (1 - a);
  if (k < a) return (top * k * k) / (2 * a);
  if (k > 1 - a) return 1 - (top * (1 - k) ** 2) / (2 * a);
  return top * (k - a / 2);
};
const [v, v2, v3] = [new T.Vector3(), new T.Vector3(), new T.Vector3()];
const p2 = new T.Vector2();
const ray = new T.Raycaster();
