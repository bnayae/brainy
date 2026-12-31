import * as T from "three";
import { Circles, RADIUS } from "../../street/circles";
import { Pictures } from "../../street/place/place";
import { type BallUniforms, ball, ballUniforms, LEAN, Mask, MIDDLE, place, R } from "./ball";
import { type Country, countryAt, type LonLat, loadEarth, lonLat, wayTo } from "./earth";
import { type Land, lands } from "./lands";
import { type Eye, HIGH, Landscape, picturesOf } from "./landscape";
import { Piece } from "./piece";
import { Wave } from "./wave";

/** What the globe says now, and what its button does: it chooses the country at the mark, or goes back to the globe. */
export interface GlobeSays {
  name: string;
  text: string;
  act: "choose" | "back";
  /** The country that is asked for, as long as nobody found it, and how it goes: a wrong one was chosen, and how many hints were given. */
  asks?: { id: string; missed: boolean; hints: number };
}
/** Where the ring lies that turns the globe, in pixels of the page, and where on it one holds it, in degrees. */
export interface Dial {
  x: number;
  y: number;
  r: number;
  turn: number;
  /** How much of it is there, from 0 to 1. */
  show: number;
  /** The mark on the globe: the button chooses the country under it. */
  mark: [x: number, y: number];
}
export interface GlobeOptions {
  gl: T.WebGLRenderer;
  scene: T.Scene;
  /** The painted globe of the street, whose place this one takes, its foot, and the painting they wear. */
  old?: T.Mesh;
  stand?: T.Mesh;
  wears?: T.Texture;
  signal: AbortSignal;
  /** For a phone: fewer sides on what is round. */
  light: boolean;
  calm: boolean;
  onSays(says: GlobeSays | null): void;
  onDial(dial: Dial): void;
  /** A country was found, or somewhere else was touched. */
  onSound(name: "tap" | "right" | "place"): void;
}

const files = {
  map: new URL("../../../assets/town/globe/map.webp", import.meta.url).href,
  lands: new URL("../../../assets/town/globe/lands.bin", import.meta.url).href,
};
/** From which side one looks at the globe: 0 is from z. */
const SIDE = -0.55;
const BACK = new T.Vector3(Math.sin(SIDE), 0, Math.cos(SIDE));
const RIGHT = new T.Vector3(Math.cos(SIDE), 0, -Math.sin(SIDE));
/**
 * The circle before it: how far to the right of the globe, and how far towards us. There one is seen from head to foot and
 * hides nothing of it, and that is another place in an upright picture than in one on its side.
 */
const STANDS: Record<"up" | "wide", [aside: number, near: number]> = { up: [-1.7, 3.5], wide: [-3.4, 0.9] };
/** The middle of the circle in which one stands to turn it. */
export const spotOf = (upright: boolean): [x: number, z: number] => {
  const [aside, near] = STANDS[upright ? "up" : "wide"];
  const p = MIDDLE.clone().addScaledVector(BACK, near).addScaledVector(RIGHT, aside);
  return [p.x, p.z];
};
/** Seconds until the camera is at the globe. */
const COMES = 1.15;
/** How long the name of a country stays that wasn't the one that was asked for, in seconds. */
const SAYS = 6;
/** For how long a hint shows a country, in seconds. */
const SHOWS = 3.5;
/** The moments of a country that rises, in seconds after it was chosen, and of its way home. */
const UP = { lift: 0.6, fly: 1.45, open: 1.5, end: 3.8 };
const HOME = 2.7;
/** Going back is quicker for whoever walks away. */
const HURRY = 1.8;

const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
/** Goes a little too far, and settles. */
const over = (t: number, a: number, b: number) => {
  const q = T.MathUtils.clamp((t - a) / (b - a), 0, 1) - 1;
  return 1 + 2 * q * q * q + q * q;
};
const half = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;

/** A country that rises, and what is with it. `t` counts up to its end, and `home` from there. */
interface Story {
  country: Country;
  land?: Land;
  piece: Piece;
  t: number;
  home: number;
  /** It goes all the way: it comes near, and with it its landscape. */
  far: boolean;
  view: Landscape | null;
  ready: boolean;
}

/** How far it leans towards us for whoever looks at this latitude, and away for what is far in the south. */
const nodTo = (lat: number) =>
  T.MathUtils.clamp(lat > 0 ? (lat - 20) * 0.75 : (lat + 25) * 0.6, lat > 0 ? 0 : -20, lat > 0 ? 34 : 0);
const leaning = (nod: number) =>
  new T.Quaternion().setFromAxisAngle(RIGHT, nod * T.MathUtils.DEG2RAD).multiply(LEAN);

/** The globe in the street of countries. One turns it, looks for a country, and the country comes out of its place. */
export class Globe {
  readonly #o: GlobeOptions;
  readonly #pictures: Pictures;
  readonly #group = new T.Group();
  readonly #ball: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #u: BallUniforms;
  readonly #mask: Mask;
  readonly #earth: Country[];
  readonly #wave = new Wave();
  readonly #circle: Circles;
  readonly #blank: T.Texture;
  readonly #eye = new T.PerspectiveCamera();
  /** The eye when a landscape is there and nothing sways: for it the landscape is laid out. */
  readonly #still = new T.PerspectiveCamera();
  #time = 0;
  /** 1 when the camera is at the globe. */
  #look = 0;
  #on = false;
  /** How the ball is turned, in degrees, how fast it still turns by itself, and where it goes to. */
  #turn = 0;
  #speed = 0;
  #goal: number | null = null;
  /** How far north the mark is. */
  #north = 0;
  /** The latitude to which a hint takes the mark, or null. */
  #goes: number | null = null;
  /** How far the globe leans towards us, in degrees: from below one wouldn't see Iceland. */
  #nod = 0;
  #story: Story | null = null;
  #next: Country | null = null;
  /** Which of the countries is asked for. After the last one everyone looks around as they like. */
  #asked = 0;
  #missed = false;
  #hints = 0;
  /** Until when the light runs round what is asked for. */
  #shows = 0;
  #says = "";
  #own: { name: string; text: string; until: number } | null = null;
  #dead = false;

  static async load(o: GlobeOptions): Promise<Globe> {
    const pictures = new Pictures(o.signal);
    const [earth, map] = await Promise.all([
      loadEarth(files.lands, o.signal),
      pictures.get(files.map, 4096, undefined, T.NoColorSpace),
    ]);
    map.wrapS = T.RepeatWrapping;
    map.anisotropy = 8;
    const globe = new Globe(o, pictures, earth, map);
    try {
      // Whatever comes later is ready now, or the first country that rises would stop the picture.
      const first = globe.#country(lands[0]?.id) ?? earth[0];
      const piece = first && new Piece(first, globe.#u, undefined, globe.#blank);
      const all = new T.Group();
      if (piece) all.add(piece.group, piece.beam);
      await Promise.all([
        o.gl.compileAsync(globe.#ball, globe.#eye, o.scene),
        o.gl.compileAsync(all, globe.#eye, o.scene),
        o.gl.compileAsync(globe.#circle.group, globe.#eye, o.scene),
        o.gl.compileAsync(globe.#wave.scene, globe.#wave.camera),
      ]);
      o.gl.initTexture(map);
      globe.#first = piece ?? null;
    } catch (e) {
      globe.dispose();
      throw e;
    }
    if (o.signal.aborted) globe.dispose();
    else o.scene.add(globe.#group, globe.#circle.group);
    return globe;
  }
  /** Holds on to the programs of a piece until the first real one. */
  #first: Piece | null = null;

  private constructor(o: GlobeOptions, pictures: Pictures, earth: Country[], map: T.Texture) {
    this.#o = o;
    this.#pictures = pictures;
    this.#earth = earth;
    this.#mask = new Mask();
    this.#u = ballUniforms(map, this.#mask.texture);
    this.#ball = ball(this.#u, o.light);
    this.#blank = new T.DataTexture(new Uint8Array([217, 180, 94, 255]), 1, 1);
    this.#blank.needsUpdate = true;
    this.#group.position.copy(MIDDLE);
    this.#group.add(this.#ball);
    this.#circle = new Circles(
      { inked: false, line: "#fff3d6", fill: ["#8fd0ff"], wear: 0.3 },
      "#8b2cff",
      1,
      false,
    );
    this.#begin();
  }
  #country(id?: string) {
    return this.#earth.find((c) => c.id === id);
  }
  get #wanted(): Country | undefined {
    return this.#country(lands[this.#asked]?.id);
  }
  /** From here one doesn't see what is asked for: one has to look for it. */
  #begin() {
    const wanted = this.#wanted;
    this.#turn = (wanted ? this.#front(wanted.at, false) : 0) - 74;
    this.#goal = null;
    this.#speed = 0;
  }

  // ---- What the street asks

  /** Someone is at the globe, so a finger on the picture turns it, and doesn't look around. */
  get on(): boolean {
    return this.#look > 0.3;
  }
  /** Nothing of the street is seen. */
  get whole(): boolean {
    return this.#waves >= 1 && !!this.#story?.view;
  }
  /** Which way whoever stands here looks, and from where the camera of the street would look at the globe. */
  facing(x: number, z: number): number {
    return Math.atan2(MIDDLE.x - x, MIDDLE.z - z);
  }
  get side(): number {
    return SIDE;
  }

  // ---- Hands

  /** The globe goes with a finger that moves over it: so far, in pixels of the page. */
  drag(dx: number, dy: number, dt: number) {
    if (this.#story?.far) return;
    const each = 1 / (this.#dial.r * T.MathUtils.DEG2RAD || 1);
    this.#goal = null;
    this.#turn += dx * each;
    this.#goes = null;
    this.#north = T.MathUtils.clamp(this.#north - dy * each, -58, 72);
    this.#speed = dt > 0 ? mix(this.#speed, (dx * each) / dt, 0.5) : 0;
    this.#quiet();
  }
  /** The finger left it. It goes on turning, unless the finger had stopped before. */
  let(rested: boolean) {
    if (rested || Math.abs(this.#speed) < 12) this.#speed = 0;
  }
  /** The ring is turned by so many degrees, or an arrow is pressed. */
  spin(by: number, slowly = false) {
    if (this.#story?.far) return;
    this.#speed = 0;
    if (slowly) this.#goal = (this.#goal ?? this.#turn) + by;
    else {
      this.#goal = null;
      this.#turn += by;
    }
    this.#quiet();
  }
  /** The mark goes north or south, for whoever has no finger on the globe. */
  climb(by: number) {
    if (this.#story?.far) return;
    this.#goes = null;
    this.#north = T.MathUtils.clamp(this.#north + by, -58, 72);
  }
  /** Whoever goes on looking has read what was said. */
  #quiet() {
    if (this.#own && this.#time > this.#own.until - SAYS + 1.2) this.#own = null;
  }
  /** A finger touched the picture there: 0 to 1, from the left and from the top. */
  tap(x: number, y: number, camera: T.PerspectiveCamera) {
    if (this.#story?.far) return;
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), camera);
    const hit = ray.ray.intersectSphere(new T.Sphere(MIDDLE, R), new T.Vector3());
    if (!hit) return;
    const at = this.#on3D(hit);
    this.#goes = null;
    this.#north = T.MathUtils.clamp(at[1], -58, 72);
    this.#pick(at);
  }
  /** The button: it chooses what is under the mark, or goes back. */
  act() {
    if (this.#story?.far) return this.back();
    if (this.#look > 0.6) this.#pick(this.#marked);
  }
  /** The first hint turns the globe to the side where the country is, and the next one shows it. */
  hint() {
    const wanted = this.#wanted;
    if (!wanted || this.#story?.far) return;
    this.#own = null;
    this.#speed = 0;
    const aside = this.#hints ? 0 : 28;
    this.#goal = this.#turn + half(this.#front(wanted.at, false) + aside - this.#turn);
    if (this.#hints++) {
      if (this.#story) this.#end();
      this.#mask.draw(wanted, this.#u.box.value);
      this.#shows = this.#time + SHOWS;
      // The mark goes there too, so that the button chooses it.
      this.#goes = T.MathUtils.clamp(wanted.at[1], -58, 72);
    }
    this.#o.onSound("tap");
  }
  back() {
    const s = this.#story;
    if (!s?.far || s.home) return;
    s.home = 0.001;
    this.#o.onSound("tap");
  }
  #on3D(p: T.Vector3): LonLat {
    const v = this.#group.worldToLocal(p.clone());
    return lonLat(v.x, v.y, v.z);
  }
  /** On the line that looks at us, as far north as the mark is. */
  get #marked(): LonLat {
    return [this.#on3D(this.#eye.position)[0], this.#north];
  }
  #pick(at: LonLat) {
    const wanted = this.#wanted;
    const country = countryAt(this.#earth, at, wanted);
    this.#speed = 0;
    const way = (from: LonLat) => wanted && `כדי להגיע ל${wanted.name} ממשיכים ${wayTo(from, wanted.at)}.`;
    if (!country) {
      this.#tell("כאן ים", way(at) ?? "");
      this.#o.onSound("tap");
      return;
    }
    const right = country === wanted;
    if (!right && wanted) this.#missed = true;
    if (!right) this.#tell(country.name, way(country.at) ?? this.#land(country)?.fact ?? "");
    this.#o.onSound(right ? "right" : "tap");
    if (this.#story?.country === country && !this.#story.home) return;
    this.#next = country;
    if (this.#story && !this.#story.home) this.#story.home = 0.001;
  }
  #tell(name: string, text: string) {
    this.#own = { name, text, until: this.#time + SAYS };
  }
  #land(country: Country) {
    return lands.find((l) => l.id === country.id);
  }

  // ---- A country that rises

  /** Which turn brings a point of the globe to the front. */
  #front(at: LonLat, open: boolean): number {
    this.#stand(this.#still, open ? 1 : 0, 0);
    const eye = this.#still.position.clone().sub(MIDDLE).normalize();
    const p = place(at);
    // On the plane that turns: the angle between where it is and where one looks from.
    const e = eye.applyQuaternion(leaning(nodTo(at[1])).invert());
    return (Math.atan2(e.x, e.z) - Math.atan2(p.x, p.z)) * T.MathUtils.RAD2DEG;
  }
  #start(country: Country) {
    const land = this.#land(country);
    // Only what was asked for goes all the way, or anything that has a landscape when nothing is asked for.
    const far = country === this.#wanted || (!this.#wanted && !!land);
    const piece = new Piece(country, this.#u, land, this.#blank);
    this.#first?.dispose();
    this.#first = null;
    this.#shows = 0;
    this.#mask.draw(country, this.#u.box.value);
    this.#u.deep.value = 0.085 * piece.thin;
    this.#o.scene.add(piece.group, piece.beam);
    piece.group.visible = piece.beam.visible = false;
    const story: Story = { country, land, piece, t: 0, home: 0, far, view: null, ready: !far };
    this.#story = story;
    if (far) {
      this.#goal = this.#turn + half(this.#front(country.at, false) - this.#turn);
      // The pictures of the country before are let go: all of them together would fill a phone.
      const entry = land?.landscape;
      const both = entry ? [...picturesOf(entry, true), ...picturesOf(entry, false)] : [];
      const own = [...(land?.face ? [land.face.picture] : []), ...both];
      this.#pictures.keep([[files.map, 4096], ...own.map((url): [string, number] => [url, 2048])]);
      void this.#fetch(story);
    }
  }
  /** What only this country has comes now. Without a net it rises without it. */
  async #fetch(story: Story) {
    const { land, piece } = story;
    const get = (url: string) => this.#pictures.get(url, 2048, undefined, T.NoColorSpace);
    try {
      const [face] = await Promise.all([land?.face && get(land.face.picture), this.#see(story)]);
      if (face && this.#story === story) piece.wear(face);
    } catch (e) {
      if (!this.#dead) console.warn("This landscape can't come:", e);
    }
    story.ready = true;
  }
  /** Which way the picture stood when a landscape was last asked for. */
  #asks = 0;
  async #see(story: Story) {
    const entry = story.land?.landscape;
    if (!entry) return;
    const mine = ++this.#asks;
    const up = this.#upright;
    const urls = picturesOf(entry, up);
    const all = new Map<string, T.Texture>();
    await Promise.all(
      urls.map(async (url) => {
        const t = await this.#pictures.get(url, 2048, undefined, T.NoColorSpace);
        t.anisotropy = 8;
        all.set(url, t);
      }),
    );
    if (this.#dead || this.#story !== story || mine !== this.#asks) return;
    this.#stand(this.#still, 1, 0);
    const eye: Eye = { camera: this.#still, right: RIGHT, side: SIDE };
    const { gl, stand, wears } = this.#o;
    const view = new Landscape(entry, (url) => all.get(url) as T.Texture, up, eye, stand, wears);
    await gl.compileAsync(view.scene, this.#still);
    if (this.#dead || this.#story !== story || mine !== this.#asks) return view.dispose();
    // One picture for each frame goes to the graphics chip, so that nothing stops while the country rises.
    for (const t of all.values()) {
      gl.initTexture(t);
      await new Promise((done) => setTimeout(done, 24));
      if (this.#dead) return view.dispose();
    }
    if (this.#story !== story) return view.dispose();
    story.view?.dispose();
    story.view = view;
  }
  #end() {
    const s = this.#story;
    if (!s) return;
    if (s.country === this.#wanted) {
      this.#asked++;
      this.#own = null;
      this.#missed = false;
      this.#hints = 0;
    }
    s.piece.dispose();
    s.view?.dispose();
    this.#first = null;
    this.#story = null;
    this.#u.lit.value = this.#u.gap.value = this.#u.fall.value = 0;
  }

  // ---- One picture after another

  #aspect = 1;
  get #upright() {
    return this.#aspect < 1;
  }
  /** Where the eye is: near while one looks for a country, further away when its landscape is there. */
  #stand(eye: T.PerspectiveCamera, open: number, sway: number) {
    const up = this.#upright;
    // A very narrow picture still holds the whole globe.
    const far = (up ? mix(16, 21.5, open) : mix(13.2, 15.6, open)) * Math.max(1, 0.45 / this.#aspect);
    eye.fov = up ? 50 : 40;
    eye.aspect = this.#aspect;
    eye.near = 0.25;
    eye.far = 900;
    eye.position
      .copy(MIDDLE)
      .addScaledVector(BACK, far)
      .addScaledVector(RIGHT, sway * 1.6);
    eye.position.y = up ? 3.3 : 3.1;
    const at = MIDDLE.clone().addScaledVector(RIGHT, sway * 0.25);
    at.y = up ? mix(2.95, 3.75, open) : mix(4.12, 3.95, open);
    eye.lookAt(at);
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld(true);
  }
  /** How much of the landscape is there. */
  get #waves(): number {
    const s = this.#story;
    if (!s?.view) return 0;
    return s.home ? 1 - ease(s.home, 0.5, 2.4) : ease(s.t, UP.open + 0.05, UP.end - 0.1);
  }
  readonly #dial: Dial = { x: 0, y: 0, r: 1, turn: 0, show: 0, mark: [0, 0] };

  /**
   * One picture on. `camera` stands where the street wants it, and goes to the globe as long as someone is in the circle.
   * `x` and `z` are where the player is, and `w` and `h` the size of the picture on the page.
   */
  step(dt: number, x: number, z: number, camera: T.PerspectiveCamera, [w, h]: [w: number, h: number]) {
    const { calm } = this.#o;
    const was = this.#upright;
    this.#aspect = camera.aspect;
    this.#time += dt;
    this.#circle.place(0, ...spotOf(this.#upright));
    const far = (up: boolean) => {
      const [a, b] = spotOf(up);
      return Math.hypot(x - a, z - b);
    };
    // Whoever turns the phone stays at the globe.
    const on = this.#on ? Math.min(far(true), far(false)) < RADIUS + 0.7 : far(this.#upright) < RADIUS + 0.25;
    if (on !== this.#on) {
      this.#on = on;
      this.#own = null;
      if (on) {
        this.#o.onSound("tap");
        if (!this.#wanted) this.#asked = 0;
        if (this.#look === 0) this.#begin();
      } else if (this.#story && !this.#story.home) this.#story.home = 0.001;
    }
    this.#circle.step(dt, on ? 0 : -1, calm);
    this.#tale(calm ? 1e3 : dt * (on ? 1 : HURRY));
    // Walking away the picture stays until the street is back.
    const to = on || this.#waves > 0 ? 1 : 0;
    this.#look = T.MathUtils.clamp(this.#look + (to ? dt : -dt) / (calm ? 1e-3 : COMES), 0, 1);

    const s = this.#story;
    const open = this.#waves && s ? this.#open(s) : 0;
    this.#stand(this.#eye, open, calm ? 0 : 0.55 * Math.sin(this.#time * 0.42) * open);
    this.#roll(dt, open);
    if (s) this.#raise(s);
    else if (this.#shows) {
      const left = this.#shows - this.#time;
      this.#u.lit.value = calm ? Number(left > 0) : ease(SHOWS - left, 0, 0.4) * ease(left, 0, 0.5);
      if (left <= 0) this.#shows = 0;
    }
    const { come } = this.#u;
    if (come.value < 1) {
      come.value = calm ? 1 : Math.min(1, come.value + dt * 1.6);
      if (come.value === 1 && this.#o.old) this.#o.old.visible = false;
    }
    if (this.#look > 0) {
      const k = ease(this.#look, 0, 1);
      camera.position.lerp(this.#eye.position, k);
      camera.quaternion.slerp(this.#eye.quaternion, k);
      camera.fov = mix(camera.fov, this.#eye.fov, k);
      camera.updateProjectionMatrix();
    }
    camera.updateMatrixWorld(true);
    // The other way round it is another landscape. On the same side only the edges move.
    if (s?.view && was !== this.#upright) void this.#see(s).catch(() => {});
    this.#show(camera, w, h, open);
  }
  #open(s: Story) {
    return s.home ? 1 - ease(s.home, 0.5, 2.5) : ease(s.t, UP.open, UP.end - 0.2);
  }
  /** The picture has got another size. */
  resize(aspect: number) {
    this.#aspect = aspect;
    if (!this.#story?.view) return;
    this.#stand(this.#still, 1, 0);
    this.#story.view.lay();
  }
  #tale(dt: number) {
    const s = this.#story;
    if (!s) {
      if (this.#next && this.#on) this.#start(this.#next);
      this.#next = null;
      return;
    }
    if (s.home) {
      // What only rose a little is back at once.
      s.home += dt * (s.far ? 1 : 2.4);
      if (s.home >= (s.far ? HOME : 1.2)) this.#end();
      return;
    }
    let end: number = s.far ? UP.end : 1.2;
    if (s.far) {
      // First it comes to the front, and it flies only when what it brings along is here.
      if (this.#goal !== null && Math.abs(this.#goal - this.#turn) > 3) end = UP.lift;
      else if (!s.ready) end = UP.fly;
    } else if (!this.#own || this.#own.name !== s.country.name) s.home = 0.001;
    s.t = Math.min(end, s.t + dt);
  }
  #roll(dt: number, open: number) {
    const s = this.#story;
    if (this.#goal !== null) {
      const off = this.#goal - this.#turn;
      this.#turn += this.#o.calm ? off : off * (1 - Math.exp(-dt * 4.2));
      if (Math.abs(off) < 0.05 && !s?.far) this.#goal = null;
    } else if (this.#speed) {
      this.#turn += this.#speed * dt;
      this.#speed *= Math.exp(-dt * 2.6);
      if (Math.abs(this.#speed) < 1) this.#speed = 0;
    }
    if (this.#goes !== null) {
      this.#north = mix(this.#north, this.#goes, this.#o.calm ? 1 : 1 - Math.exp(-dt * 4.2));
      if (Math.abs(this.#goes - this.#north) < 0.05) this.#goes = null;
    }
    // With the landscape it turns a little further, so that one sees into the empty place.
    const spin = new T.Quaternion().setFromAxisAngle(
      new T.Vector3(0, 1, 0),
      (this.#turn + (s?.far ? 17 * open : 0)) * T.MathUtils.DEG2RAD,
    );
    const seen = s?.far ? s.country.at[1] : this.#shows && this.#wanted ? this.#wanted.at[1] : this.#north;
    this.#nod = mix(this.#nod, nodTo(seen), this.#o.calm ? 1 : 1 - Math.exp(-dt * 3.4));
    this.#group.quaternion.copy(leaning(this.#nod)).multiply(spin);
    this.#group.updateMatrixWorld(true);
    this.#u.turn.value.setFromMatrix4(this.#group.matrixWorld);
  }
  /** Where the piece is: first straight out of its place, and then where one sees it well. */
  #raise(s: Story) {
    const { piece } = s;
    const { lit, gap, fall } = this.#u;
    const [t, h] = [s.t, s.home];
    const back = s.far ? [1.2, 2.1, 2, 2.6] : [0, 0.8, 0.5, 1.2];
    const [b0 = 0, b1 = 0, b2 = 0, b3 = 0] = back;
    const rise = (s.far ? ease(t, UP.lift, UP.lift + 0.8) : ease(t, 0.25, 0.95)) * (1 - ease(h, b0, b1));
    const fly = s.far && t > UP.fly ? over(t, UP.fly, 3.3) * (1 - ease(h, 0, 1.7)) : 0;
    lit.value = ease(t, 0.05, 0.4) * (1 - ease(h, b2, b3));
    const up = piece.up.clone().applyQuaternion(this.#group.quaternion);
    const high = (s.far ? 0.42 : 0.2) * Math.max(0.35, piece.thin);
    const from = this.#group
      .localToWorld(piece.up.clone().multiplyScalar(R))
      .addScaledVector(up, rise * high);
    const share = T.MathUtils.clamp(fly, 0, 1);
    const g = piece.group;
    g.visible = rise > 0.001 || fly > 0.001;
    if (fly) {
      const to = this.#near(piece);
      g.position.lerpVectors(from, to.at, fly).addScaledVector(up, Math.sin(share * Math.PI) * 0.9);
      g.quaternion.slerpQuaternions(this.#group.quaternion, to.turn, share);
      g.scale.setScalar(mix(1, to.size, fly));
    } else {
      g.position.copy(from);
      g.quaternion.copy(this.#group.quaternion);
      g.scale.setScalar(1);
    }
    gap.value = g.visible ? 1 : 0;
    fall.value = rise * high + Math.max(0, fly) * 1.2;
    piece.own.value = s.land?.face && piece.blank !== this.#blank ? ease(fly, 0.1, 0.8) : 0;
    piece.light.value = ease(fly, 0.05, 0.6);
    piece.shine(this.#group);
  }
  #near(piece: Piece) {
    const up = this.#upright;
    const eye = this.#eye;
    const time = this.#o.calm ? 0 : this.#time;
    const high = up ? HIGH.up : HIGH.wide;
    const side = (this.#aspect * high) / 2;
    const x = Math.max(up ? -64 : -168, -side + 92);
    const y = up ? 284 : 178;
    const d = eye.position.distanceTo(MIDDLE) - (up ? 3.2 : 3);
    const k = (2 * d * Math.tan((eye.fov * T.MathUtils.DEG2RAD) / 2)) / high;
    const to = (v: T.Vector3) => v.applyQuaternion(eye.quaternion);
    const at = eye.position
      .clone()
      .addScaledVector(eye.getWorldDirection(new T.Vector3()), d)
      .addScaledVector(to(new T.Vector3(1, 0, 0)), x * k)
      .addScaledVector(to(new T.Vector3(0, 1, 0)), (high / 2 - y + Math.sin(time * 1.5) * 2.2) * k);
    // Its face towards us, north up, and a little from the side, so that one sees how thick it is.
    const z2 = piece.up;
    const y2 = new T.Vector3(0, 1, 0).addScaledVector(z2, -z2.y).normalize();
    const flat = new T.Quaternion()
      .setFromRotationMatrix(new T.Matrix4().makeBasis(y2.clone().cross(z2), y2, z2))
      .invert();
    const lean = new T.Euler(
      -0.3 + Math.sin(time * 1.1) * 0.05,
      (up ? 0.46 : 0.5) + Math.sin(time * 0.8) * 0.14,
      0,
    );
    const turn = flat.premultiply(eye.quaternion.clone().multiply(new T.Quaternion().setFromEuler(lean)));
    return { at, turn, size: (up ? NEARS.up : NEARS.wide) / piece.size };
  }
  /** Tells the page where the ring is and what is said. */
  #show(camera: T.PerspectiveCamera, w: number, h: number, open: number) {
    const page = (v: T.Vector3): [number, number] => {
      v.project(camera);
      return [(v.x * 0.5 + 0.5) * w, (0.5 - v.y * 0.5) * h];
    };
    const [x, y] = page(MIDDLE.clone());
    const [e, f] = page(MIDDLE.clone().add(new T.Vector3(R, 0, 0).applyQuaternion(camera.quaternion)));
    const d = this.#dial;
    d.x = x;
    d.y = y;
    d.r = Math.hypot(e - x, f - y);
    d.turn = this.#turn;
    d.show = ease(this.#look, 0.7, 1) * (1 - open) * (this.#story?.far ? 0 : 1);
    d.mark = page(this.#group.localToWorld(place(this.#marked).multiplyScalar(R)));
    this.#o.onDial(d);

    if (this.#own && this.#time > this.#own.until) this.#own = null;
    const says = this.#look > 0.5 && this.#on ? this.#words : null;
    const key = says ? JSON.stringify(says) : "";
    if (key === this.#says) return;
    this.#says = key;
    this.#o.onSays(says);
  }
  get #words(): GlobeSays {
    const s = this.#story;
    if (s?.far && !s.home) {
      const text = s.t > UP.lift + 2.2 || (s.t > UP.lift && this.#o.calm) ? (s.land?.fact ?? "") : "";
      return { name: s.country.name, text, act: "back" };
    }
    if (s?.far) return { name: s.country.name, text: "", act: "back" };
    const wanted = this.#wanted;
    const says = this.#own ?? { name: wanted ? `איפה ${wanted.name}?` : "לאיזו מדינה עכשיו?", text: "" };
    const asks = wanted && { id: wanted.id, missed: this.#missed, hints: this.#hints };
    return { name: says.name, text: says.text, act: "choose", asks };
  }

  /** Over the picture of the street, or in its place: the landscape, with the globe and whoever stands before it. */
  draw(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, guests: T.Object3D[]) {
    const s = this.#story;
    const share = this.#waves;
    if (!s?.view || share <= 0) return;
    if (share < 1) this.#wave.keep(gl);
    s.view.step(this.#o.calm ? 0 : this.#time);
    const all = [this.#group, s.piece.group, s.piece.beam, ...guests];
    const homes = all.map((o) => o.parent);
    s.view.guests.add(...all);
    gl.render(s.view.scene, camera);
    all.forEach((o, i) => {
      homes[i]?.add(o);
    });
    if (share < 1) this.#wave.draw(gl, share, new T.Vector3(MIDDLE.x, 0.2, MIDDLE.z), camera);
  }
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#story?.piece.dispose();
    this.#story?.view?.dispose();
    this.#first?.dispose();
    this.#story = this.#first = null;
    this.#group.removeFromParent();
    this.#ball.geometry.dispose();
    this.#ball.material.dispose();
    this.#circle.group.removeFromParent();
    this.#circle.dispose();
    this.#mask.dispose();
    this.#blank.dispose();
    this.#wave.dispose();
    this.#pictures.dispose();
  }
}
/** How large a country is when it has come near, in metres, whatever its size on the globe. */
const NEARS = { up: 4.2, wide: 4.3 };
