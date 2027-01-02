import { Example, type ExamplePage, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import { allHere } from "../../later";
import { Circles, RADIUS } from "../../street/circles";
import { Pictures } from "../../street/place/place";
import type { Asks } from "../lab/data";
import { another } from "./another";
import { type BallUniforms, ball, ballUniforms, LEAN, Mask, MIDDLE, place, R } from "./ball";
import {
  type Country,
  countryAt,
  crowd,
  type Earth,
  FAR,
  type LonLat,
  loadEarth,
  sizeOf,
  wayTo,
} from "./earth";
import { BACK, inRoom, RIGHT, SIDE, stand } from "./eye";
import { Fingers } from "./fingers";
import { Gaze, REST } from "./gaze";
import { lands as all, type Land } from "./lands";
import { type Eye, HIGH, Landscape, mostOf, picturesOf, plainOf } from "./landscape";
import { Lines } from "./lines";
import { earthMap } from "./map";
import { Names } from "./names";
import { Paintings } from "./paintings";
import { Piece } from "./piece";
import type { Sign, Tour } from "./tour";
import { Turns } from "./turns";
import { Wave } from "./wave";

/** What the globe says now, and what its button does: it chooses the country at the mark, or goes back to the globe. */
export interface GlobeSays {
  name: string;
  text: string;
  act: "choose" | "back" | "guess";
  /** How many times one says that one country goes into the other, as long as that is asked. */
  amount?: number;
  /** Back to this country, and not to the globe yet. */
  to?: string;
  /** How near one is: as far as it goes, as close as it goes, or between the two. */
  near: "far" | "some" | "close";
  /** The country that is asked for, as long as nobody found it, and how it goes: a wrong one was chosen, and how many hints were given. */
  asks?: Asks;
  /** This is another country, and which step one looks at of how it is found. */
  example?: ExamplePage;
}
/** A name that stands in the landscape of a country, and where that is on the page, in pixels. */
export type GlobeSign = Omit<Sign, "at"> & { x: number; y: number };
/** Where the ring lies that turns the globe, in pixels of the page, and where on it one holds it, in degrees. */
export interface Dial {
  x: number;
  y: number;
  r: number;
  turn: number;
  /** How much of it is there, from 0 to 1, and how much of its ring: near by the globe is larger than the picture. */
  show: number;
  ring: number;
  /** The mark on the globe: the button chooses the country under it. */
  mark: [x: number, y: number];
}
type Held = Awaited<ReturnType<typeof earthMap>>;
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
  /** What is needed next, so that it can come ahead: the pictures of the country that is asked for. */
  onNext?(files: string[]): void;
}

const files = {
  lands: new URL("../../../assets/town/globe/lands.bin", import.meta.url).href,
};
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
/** The countries that the globe asks about. */
const lands = all.filter((l) => !l.waits);
/** Seconds until the camera is at the globe. */
const COMES = 1.15;
/** How long the name of a country stays that wasn't the one that was asked for, in seconds. */
const SAYS = 6;
/** How many hints there are about a country, and after how many mistakes one may look for a larger one instead. */
const HINTS = 2;
const HARD = 2;
/** A finger means what is so close to it, in pixels of the page: in the sea, and on a neighbour of what is asked for. */
const MEANS = { sea: 22, land: 12 };
/** Where so many countries are so close together, and each so small, a touch comes nearer and doesn't guess. */
const CROWD = { many: 3, finger: 10, mark: 5, small: 46, nearer: 3.2 };
/** A country that is smaller than this, in degrees, is looked for from near by. */
const TINY = 6;
/** So large an example shows a country, in pixels of the page. */
const SHOWN = 90;
/** One press on nearer or further. */
const STEP = 1.7;
/** The moments of a country that rises, in seconds after it was chosen, and of its way home. */
const UP = { lift: 0.6, fly: 1.45, open: 1.5, end: 3.8 };
const HOME = 2.7;
/** How long its landscape takes to open. That begins when it is here, which may be after the country has risen. */
const OPENS = UP.end - UP.open;
/** So long a country waits in the air for what it brings along, in seconds. Then it comes near without it. */
const PATIENCE = 2.5;
/** Going back is quicker for whoever walks away. */
const HURRY = 1.8;

const ease = (t: number, a: number, b: number) => T.MathUtils.smoothstep(t, a, b);
const mix = T.MathUtils.lerp;
/** How far the globe goes to the side when one looks at what the country has, in metres, and how near to a thing a touch means it, in pixels. */
const ASIDE = { up: 10, wide: 17 };
const TOUCH = 46;
/** Goes a little too far, and settles. */
const over = (t: number, a: number, b: number) => {
  const q = T.MathUtils.clamp((t - a) / (b - a), 0, 1) - 1;
  return 1 + 2 * q * q * q + q * q;
};

/** A country that rises, and what is with it. `t` counts up to its end, and `home` from there. */
interface Story {
  country: Country;
  land?: Land;
  piece: Piece;
  t: number;
  home: number;
  /** How long its landscape has been opening, in seconds. */
  open: number;
  /** Since when it waits in the air. */
  waits?: number;
  /** Its landscape couldn't come. */
  missing?: boolean;
  /** It goes all the way: it comes near, and with it its landscape. */
  far: boolean;
  view: Landscape | null;
  /** What there is to know about it. */
  tour: Tour | null;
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
  readonly #paintings: Paintings;
  readonly #blank: T.Texture;
  readonly #eye = new T.PerspectiveCamera();
  /** The eye when a landscape is there and nothing sways: for it the landscape is laid out. */
  readonly #still = new T.PerspectiveCamera();
  #time = 0;
  /** 1 when the camera is at the globe. */
  #look = 0;
  #on = false;
  #roams = false;
  /** Which point of it is at the mark, and how near one is. The fingers turn it. */
  readonly #gaze: Gaze;
  readonly #fingers: Fingers;
  readonly #lines: Lines;
  readonly #names: Names;
  /** For a picture with nothing but the globe in it. */
  readonly #alone = new T.Scene();
  /** How far it is turned as the story of a country wants it, and not as the fingers left it, from 0 to 1. */
  #told = 0;
  #tells = new T.Quaternion();
  #story: Story | null = null;
  #next: Country | null = null;
  /** Which of the countries is asked for. After the last one everyone looks around as they like. */
  readonly #held: Held;
  readonly #turns = new Turns(lands.map((l) => l.id));
  #missed = 0;
  #hints = 0;
  /** Another country, and how one finds it: first its continent, then its neighbours, and then it lights up. */
  readonly #example = new Example<{ land: Land; country: Country; step: number }>();
  #looked = 0;
  /** Where the globe was before the example, and since when the light runs round its country. */
  #before = { lon: 0, lat: 0, zoom: 1 };
  #lights = 0;
  #says = "";
  #own: { name: string; text: string; until: number } | null = null;
  #dead = false;

  static async load(o: GlobeOptions): Promise<Globe> {
    const pictures = new Pictures(o.signal);
    const [earth, held] = await Promise.all([loadEarth(files.lands, o.signal), earthMap(o.scene)]);
    const { map } = held;
    const globe = new Globe(o, pictures, earth, held);
    try {
      // Whatever comes later is ready now, or the first country that rises would stop the picture.
      const first = globe.#country(lands[0]?.id) ?? earth.countries[0];
      const piece = first && new Piece(first, globe.#u, undefined, globe.#blank);
      const all = new T.Group();
      if (piece) all.add(piece.group, piece.beam);
      all.add(globe.#names.first(), globe.#lines.group);
      await Promise.all([
        o.gl.compileAsync(globe.#ball, globe.#eye, o.scene),
        o.gl.compileAsync(all, globe.#eye, o.scene),
        o.gl.compileAsync(globe.#circle.group, globe.#eye, o.scene),
        o.gl.compileAsync(globe.#wave.scene, globe.#wave.camera),
      ]);
      globe.#group.add(globe.#lines.group, globe.#names.group);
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

  private constructor(o: GlobeOptions, pictures: Pictures, { countries, lines }: Earth, held: Held) {
    this.#held = held;
    this.#o = o;
    this.#pictures = pictures;
    this.#earth = countries;
    this.#gaze = new Gaze(o.calm);
    this.#fingers = new Fingers(this.#gaze);
    this.#lines = new Lines(lines);
    this.#names = new Names(countries);
    this.#mask = new Mask();
    this.#u = ballUniforms(held.map, this.#mask.texture);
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
    this.#paintings = new Paintings(o.signal, () => this.#late());
    this.#begin();
  }
  #country(id?: string) {
    return this.#earth.find((c) => c.id === id);
  }
  get #wanted(): Country | undefined {
    return this.#country(this.#turns.now);
  }
  /** From here one doesn't see what is asked for: one has to look for it. */
  #begin() {
    const wanted = this.#wanted;
    this.#gaze.set((wanted?.at[0] ?? -74) + 74, REST);
  }

  // ---- What the street asks

  /** Someone is at the globe, so a finger on the picture turns it, and doesn't look around. */
  get on(): boolean {
    return this.#look > 0.3;
  }
  /** Nothing of the street is seen. */
  get whole(): boolean {
    return this.#fills || (this.#waves >= 1 && !!this.#story?.view);
  }
  /** One is so near that the globe is the whole picture. */
  #fills = false;
  /** Which way whoever stands here looks, and from where the camera of the street would look at the globe. */
  facing(x: number, z: number): number {
    return Math.atan2(MIDDLE.x - x, MIDDLE.z - z);
  }
  get side(): number {
    return SIDE;
  }

  // ---- Hands

  /** Where a point of the land is on the page, in pixels. */
  page(at: LonLat) {
    return this.#gaze.page(at);
  }
  /** How many fingers are on it. */
  get fingers(): number {
    return this.#fingers.many;
  }
  holds(id: number): boolean {
    return this.#fingers.has(id);
  }
  /** A finger came down, in pixels of the page, at a time in seconds. `drawn`: how many pictures were drawn so far. */
  press(id: number, x: number, y: number, t: number, drawn: number) {
    this.#fingers.press(id, x, y, t, drawn);
  }
  move(id: number, x: number, y: number, t: number) {
    if (this.#story?.far || !this.#on) return;
    this.#fingers.move(id, x, y, t);
    this.#quiet();
  }
  /** It left. `gone`: the page took it away. */
  lift(id: number, t: number, drawn: number, x: number, y: number, gone: boolean) {
    const touched = this.#fingers.lift(id, t, drawn, gone);
    if (touched && this.#story?.tour) this.#touch(x, y);
    if (!touched || this.#story?.far || !this.#on) return;
    const at = this.#gaze.land(x, y);
    if (at && !this.#example.on) this.#pick(at);
  }
  /** Nearer, or further with less than 1, around a point of the page: the wheel of a mouse, or two fingers on its pad. */
  wheel(by: number, x: number, y: number) {
    if (this.#story?.far || !this.#on) return;
    this.#gaze.come(by, x, y);
    this.#quiet();
  }
  /** One step nearer, or with -1 one step further, around the mark. */
  zoom(way: 1 | -1) {
    if (this.#story?.far) return;
    this.#gaze.come(STEP ** way);
    this.#quiet();
  }
  /** The ring is turned by so many degrees, or an arrow is pressed: near by it goes as far on the page as from afar. */
  spin(by: number, slowly = false) {
    if (this.#story?.far) return;
    this.#gaze.by(slowly ? -by / this.#gaze.zoom : -by, 0, slowly);
    this.#quiet();
  }
  /** The mark goes north or south, for whoever has no finger on the globe. */
  climb(by: number) {
    if (this.#story?.far) return;
    this.#gaze.by(0, by / this.#gaze.zoom, true);
    this.#quiet();
  }
  /** Whoever goes on looking has read what was said. */
  #quiet() {
    if (this.#own && this.#time > this.#own.until - SAYS + 1.2) this.#own = null;
  }
  /** The button: it chooses what is under the mark, or goes back. */
  act() {
    if (this.#story?.far) return this.#guess ? this.#story.tour?.compare.done() : this.back();
    if (this.#example.on) this.example("on");
    else if (this.#look > 0.6) this.#pick(this.#gaze.at, CROWD.mark);
  }
  /** One is asked how many times one country goes into another. */
  get #guess() {
    const s = this.#story;
    return (s && !s.home && s.tour?.asks) || null;
  }
  /** More, or less. It answers how much really changed. */
  turn(by: number): number {
    return this.#guess?.turn(by) ?? 0;
  }
  /** The first hint turns the globe to the side where the country is, and says on which continent. The next one says beside what. */
  hint() {
    const wanted = this.#wanted;
    if (this.#guess) this.#story?.tour?.compare.hint();
    if (!wanted || this.#story?.far || this.#example.on || this.#hints >= HINTS) return;
    this.#own = null;
    const [lon, lat] = wanted.at;
    if (!this.#hints++) this.#gaze.go({ lon: lon - 28, lat: lat * 0.6, zoom: 1 });
    this.#o.onSound("tap");
  }
  /** How one finds another country, step by step. What is asked for isn't near it. */
  example(way: Showing) {
    const wanted = this.#wanted;
    if (!wanted || this.#story?.far) return;
    const was = this.#example.on;
    show(this.#example, way, () => {
      const land = another(lands, wanted.id, (id) => this.#country(id), this.#looked++);
      const country = this.#country(land?.id);
      return land && country ? [0, 1, 2].map((step) => ({ land, country, step })) : [];
    });
    const { now } = this.#example;
    if (!now && !was) return;
    if (!was) {
      const { lon, lat, zoom } = this.#gaze;
      this.#before = { lon, lat, zoom };
      if (this.#story) this.#end();
    }
    this.#own = null;
    this.#dark();
    if (!now) this.#gaze.go(this.#before);
    else {
      const [lon, lat] = now.country.at;
      const { zoom, scale } = this.#gaze;
      const near = (SHOWN / sizeOf(now.country)) * (zoom / scale);
      if (now.step === 0) this.#gaze.go({ lon: lon - 28, lat: lat * 0.6, zoom: 1 });
      else this.#gaze.go({ lon, lat, zoom: near });
      if (now.step === 2) {
        this.#mask.draw(now.country, this.#u.box.value);
        this.#lights = this.#time;
      }
    }
    this.#o.onSound("tap");
  }
  /** No light runs round a country any more. */
  #dark() {
    if (this.#lights) this.#u.lit.value = 0;
    this.#lights = 0;
  }
  /** The largest of those that weren't asked for yet, or nothing. */
  get #larger(): Country | undefined {
    const size = (c: Country) => sizeOf(c);
    const all = this.#turns.rest.flatMap((id) => this.#country(id) ?? []);
    return all.sort((a, b) => size(b) - size(a))[0];
  }
  /** Another country is looked for instead, a larger one. Nothing is counted. */
  easier() {
    const to = this.#larger;
    if (!to || this.#story?.far) return;
    if (this.#story) this.#end();
    this.#turns.instead(to.id);
    this.#own = null;
    this.#missed = this.#hints = 0;
    this.#soon();
    this.#o.onSound("tap");
  }
  /** A thing in the landscape of the country was touched. */
  #touch(x: number, y: number) {
    const far = (s: { spot: [number, number] }) => Math.hypot(s.spot[0] - x, s.spot[1] - y);
    const near = this.#spots.filter((s) => far(s) < TOUCH).sort((a, b) => far(a) - far(b))[0];
    if (near) this.open(near.id);
  }
  /** Opens what stands there with this name. */
  open(id: string) {
    const s = this.#story;
    if (s?.tour && !s.home && s.tour.open(id)) this.#o.onSound("tap");
  }
  /** The names that stand in the landscape now. */
  signs: GlobeSign[] = [];
  #spots: { id: string; spot: [number, number] }[] = [];
  back() {
    const s = this.#story;
    if (!s?.far || s.home) return;
    if (s.tour?.back()) return this.#o.onSound("tap");
    s.home = 0.001;
    this.#o.onSound("tap");
  }
  /** `hand`: how far off, in pixels, whoever pointed there may have meant. */
  #pick(at: LonLat, hand = CROWD.finger) {
    const wanted = this.#wanted;
    const { scale, zoom, most } = this.#gaze;
    const reach = { sea: Math.min(FAR.sea, MEANS.sea / scale), land: Math.min(FAR.land, MEANS.land / scale) };
    const country = countryAt(this.#earth, at, wanted, reach);
    const close = zoom < most * 0.8 && (!country || sizeOf(country) * scale < CROWD.small);
    if (close && country !== wanted && crowd(this.#earth, at, hand / scale) >= CROWD.many) {
      this.#gaze.go({ lon: at[0], lat: at[1], zoom: zoom * CROWD.nearer });
      this.#tell("הרבה ארצות קטנות כאן", "מתקרבים, ואז בוחרים.");
      this.#o.onSound("tap");
      return;
    }
    const way = (from: LonLat) => wanted && `כדי להגיע ל${wanted.said} ממשיכים ${wayTo(from, wanted.at)}.`;
    if (!country) {
      this.#tell("כאן ים", way(at) ?? "");
      this.#o.onSound("tap");
      return;
    }
    const right = country === wanted;
    if (!right && wanted) this.#missed++;
    if (!right) this.#tell(country.name, way(country.at) ?? this.#land(country)?.fact ?? "");
    this.#o.onSound(right ? "right" : "tap");
    if (this.#story?.country === country && !this.#story.home) return;
    this.#next = country;
    if (this.#story && !this.#story.home) this.#story.home = 0.001;
  }
  #tell(name: string, text: string) {
    this.#own = { name, text, until: this.#time + SAYS };
  }
  #land(country?: Country) {
    return lands.find((l) => l.id === country?.id);
  }

  // ---- A country that rises

  /** Which turn brings a point of the globe to the front. */
  #front(at: LonLat, open: boolean): number {
    stand(this.#still, this.#aspect, open ? 1 : 0, 0);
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
    this.#lights = 0;
    this.#mask.draw(country, this.#u.box.value);
    this.#u.deep.value = 0.085 * piece.thin;
    this.#o.scene.add(piece.group, piece.beam);
    piece.group.visible = piece.beam.visible = false;
    const story: Story = {
      country,
      land,
      piece,
      t: 0,
      home: 0,
      open: 0,
      far,
      view: null,
      tour: null,
      ready: !far,
    };
    this.#story = story;
    if (far) {
      this.#turned = this.#front(country.at, false);
      this.#pose(country, 0);
      // Afterwards the globe is as the story left it, so that nothing jumps.
      const [lon, lat] = this.#gaze.middleOf(this.#tells);
      this.#gaze.go({ lon, lat, zoom: 1 });
      this.#gaze.rest();
      // The pictures of the country before are let go: all of them together would fill a phone.
      this.#keeps(land, this.#upright);
      void this.#fetch(story);
      // From here on it is fetched at once, and not one by one and a second time.
      if (allHere()) this.#o.onNext?.([]);
    }
  }
  /** What only this country has comes now. Without a net it rises without it. */
  async #fetch(story: Story) {
    const { land, piece } = story;
    const wear = async (url: string) => {
      const face = await this.#pictures.get(url, 2048, undefined, T.NoColorSpace);
      if (this.#story === story) piece.wear(face);
    };
    this.#paintings.again();
    await Promise.all([
      land?.face && wear(land.face.picture).catch(() => {}),
      this.#paintings.state === "here" && this.#paint(story),
    ]);
    story.ready = true;
  }
  async #paint(story: Story) {
    story.missing = false;
    try {
      await this.#see(story);
    } catch (e) {
      story.missing = true;
      if (!this.#dead) console.warn("This landscape can't come:", e);
    }
  }
  /** What was missing may come now. The landscape opens around the country that is up. */
  #late() {
    const s = this.#story;
    if (s?.far && !s.home && !s.view && (s.missing ?? true)) void this.#paint(s);
  }
  /** The country that is asked for comes first. */
  #soon() {
    const land = this.#land(this.#wanted);
    if (!land || !allHere()) return;
    const own = land.landscape ? picturesOf(land.landscape, this.#upright) : [];
    this.#o.onNext?.([...(land.face ? [land.face.picture] : []), ...own]);
  }
  /** Only the pictures of this country stay, and only those for the way that the picture stands. */
  #keeps(land: Land | undefined, up: boolean) {
    const entry = land?.landscape;
    const own = entry
      ? picturesOf(entry, up).map((url) => [url, mostOf(entry, up, url, this.#px(up))] as const)
      : [];
    this.#pictures.keep([...(land?.face ? [[land.face.picture, 2048] as const] : []), ...own]);
  }
  /** How many pixels a step in the picture is now. */
  #px(up: boolean) {
    return this.#o.gl.domElement.height / HIGH[up ? "up" : "wide"];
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
        const px = this.#px(up);
        const t = await this.#pictures.get(url, mostOf(entry, up, url, px), undefined, T.NoColorSpace);
        t.anisotropy = 8;
        if (plainOf(entry, up, url, px)) {
          t.generateMipmaps = false;
          t.minFilter = T.LinearFilter;
        }
        all.set(url, t);
      }),
    );
    if (this.#dead || this.#story !== story || mine !== this.#asks) return;
    stand(this.#still, this.#aspect, 1, 0);
    const eye: Eye = { camera: this.#still, right: RIGHT, side: SIDE };
    const { gl, stand: foot, wears } = this.#o;
    const view = new Landscape(entry, (url) => all.get(url) as T.Texture, up, eye, foot, wears);
    const { piece, country } = story;
    const { calm, onSound: sound } = this.#o;
    const { flag, sheets } = entry.told ?? {};
    const told = { flag: all.get(flag ?? ""), sheets: all.get(sheets ?? "") };
    const site = { view, piece, up, calm, foot: MIDDLE, country, earth: this.#earth, told, sound };
    const tour = await import("./tour").then((m) => new m.Tour(site, story.tour)).catch(() => null);
    await gl.compileAsync(view.scene, this.#still);
    const drop = () => {
      tour?.dispose();
      view.dispose();
    };
    if (this.#dead || this.#story !== story || mine !== this.#asks) return drop();
    // One picture for each frame goes to the graphics chip, so that nothing stops while the country rises.
    for (const t of all.values()) {
      gl.initTexture(t);
      await new Promise((done) => setTimeout(done, 24));
      if (this.#dead) return drop();
    }
    if (this.#story !== story || mine !== this.#asks) return drop();
    story.tour?.dispose();
    story.view?.dispose();
    story.view = view;
    story.tour = tour;
    // Whoever turned the phone has both ways until here.
    this.#keeps(story.land, up);
  }
  #end() {
    const s = this.#story;
    if (!s) return;
    if (s.country === this.#wanted) {
      this.#turns.next();
      this.#turns.seen();
      this.#own = null;
      this.#missed = 0;
      this.#hints = 0;
      if (this.#on) this.#soon();
    }
    s.tour?.dispose();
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
  /** How much of the landscape is there. */
  get #waves(): number {
    const s = this.#story;
    if (!s?.view) return 0;
    return ease(s.open, 0.05, OPENS - 0.1) * (1 - ease(s.home, 0.5, 2.4));
  }
  readonly #dial: Dial = { x: 0, y: 0, r: 1, turn: 0, show: 0, ring: 1, mark: [0, 0] };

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
    const on = this.#on
      ? Math.min(far(true), far(false)) < RADIUS + 0.7 || (this.#roams && inRoom(x, z))
      : far(this.#upright) < RADIUS + 0.25;
    // As long as one was at it, one may walk to where other countries stand, and come back from there.
    this.#roams = on && (this.#roams || !!this.#story?.tour);
    if (on !== this.#on) {
      this.#on = on;
      this.#own = null;
      if (on) {
        this.#o.onSound("tap");
        if (!this.#wanted) this.#turns.again();
        this.#turns.seen();
        if (this.#look === 0) this.#begin();
        this.#soon();
      } else {
        this.#fingers.clear();
        this.#example.close();
        this.#dark();
        this.#gaze.go({ zoom: 1 });
        if (this.#story && !this.#story.home) this.#story.home = 0.001;
      }
    }
    this.#circle.step(dt, on ? 0 : -1, calm);
    this.#tale(calm ? 1e3 : dt * (on ? 1 : HURRY));
    // Walking away the picture stays until the street is back.
    const to = on || this.#waves > 0 ? 1 : 0;
    this.#look = T.MathUtils.clamp(this.#look + (to ? dt : -dt) / (calm ? 1e-3 : COMES), 0, 1);

    const s = this.#story;
    const open = this.#waves && s ? this.#open(s) : 0;
    stand(this.#eye, this.#aspect, open, calm ? 0 : 0.55 * Math.sin(this.#time * 0.42) * open);
    s?.tour?.step(dt, this.#time, !s.home && s.open > OPENS - 0.3, x, z);
    this.#closer(s?.tour?.nearer);
    this.#gaze.fit(w, h);
    this.#roll(dt, open);
    this.#gaze.nearer(this.#eye);
    this.#sharpen(dt, [w, h]);
    if (s) this.#raise(s);
    else if (this.#lights) this.#u.lit.value = calm ? 1 : ease(this.#time - this.#lights, 0, 0.4);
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
  /** One looks closer at one point of the landscape. */
  #closer(to?: { by: number; to: T.Vector3 } | null) {
    if (!to) return;
    const eye = this.#eye;
    const at = eye
      .getWorldDirection(new T.Vector3())
      .multiplyScalar(to.to.distanceTo(eye.position))
      .add(eye.position);
    // What one looks at stays where it was in the picture.
    eye.lookAt(at.lerp(to.to, 1 - 1 / to.by));
    eye.fov = 2 * Math.atan(Math.tan((eye.fov * T.MathUtils.DEG2RAD) / 2) / to.by) * T.MathUtils.RAD2DEG;
    eye.updateProjectionMatrix();
    eye.updateMatrixWorld(true);
  }
  #open(s: Story) {
    return ease(s.open, 0, OPENS - 0.2) * (1 - ease(s.home, 0.5, 2.5));
  }
  /** The picture has got another size. */
  resize(aspect: number) {
    this.#aspect = aspect;
    if (!this.#story?.view) return;
    stand(this.#still, aspect, 1, 0);
    this.#story.view.lay();
    this.#story.tour?.step(0, this.#time);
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
      if (this.#told < 0.96 || this.#gaze.zoom > 1.04) end = UP.lift;
      else if (!s.ready) {
        if (s.t >= UP.fly) s.waits ??= this.#time;
        if (this.#time - (s.waits ?? this.#time) < PATIENCE) end = UP.fly;
      }
    } else if (!this.#own || this.#own.name !== s.country.name) s.home = 0.001;
    s.t = Math.min(end, s.t + dt);
    if (s.view && s.t >= UP.open) s.open = Math.min(OPENS, s.open + dt);
  }
  /** Which turn brings the country of the story to the front. */
  #turned = 0;
  /** How the story wants the globe to be turned. With the landscape a little further, so that one sees into the empty place. */
  #pose(country: Country, open: number) {
    const turn = (this.#turned + 17 * open) * T.MathUtils.DEG2RAD;
    this.#tells
      .copy(leaning(nodTo(country.at[1])))
      .multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), turn));
  }
  #roll(dt: number, open: number) {
    const s = this.#story;
    this.#gaze.step(dt);
    const telling = s?.far && !(s.home > 0.6);
    if (telling) this.#pose(s.country, open);
    const k = this.#o.calm ? 1 : 1 - Math.exp(-dt * (telling ? 5.5 : 3));
    this.#told = mix(this.#told, telling ? 1 : 0, k);
    if (this.#told < 1e-3) this.#told = 0;
    this.#group.quaternion.copy(this.#gaze.turn).slerp(this.#tells, this.#told);
    this.#group.updateMatrixWorld(true);
    this.#u.turn.value.setFromMatrix4(this.#group.matrixWorld);
  }
  /** What is sharper near by: the lines and the names. */
  #sharpen(dt: number, size: [w: number, h: number]) {
    const { scale, zoom, at } = this.#gaze;
    const far = this.#eye.position.distanceTo(MIDDLE);
    const out = this.#story?.far ? place(this.#gaze.middleOf(this.#group.quaternion)) : place(at);
    this.#lines.step(scale, size, this.#o.gl.getPixelRatio(), out, Math.acos(R / far));
    const names = this.#look === 1 && this.#on && !this.#story?.far;
    this.#names.step(dt, this.#gaze, size, out, names, this.#o.calm);
    this.#u.fine.value = 1 / Math.max(1, zoom ** 0.8);
    this.#fills = this.#look === 1 && !this.#story?.far && this.#gaze.fills;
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
    const high = (s.far ? 0.42 : 0.2) * Math.max(0.35, piece.thin) * this.#u.fine.value;
    const from = this.#group
      .localToWorld(piece.up.clone().multiplyScalar(R))
      .addScaledVector(up, rise * high);
    const share = T.MathUtils.clamp(fly, 0, 1);
    const g = piece.group;
    g.visible = rise > 0.001 || fly > 0.001;
    if (fly) {
      const to = this.#near(s);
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
    // What is told about has the picture for itself.
    const { aside = 0, gone = 0 } = s.tour ?? {};
    g.position.addScaledVector(RIGHT, -gone * ASIDE[this.#upright ? "up" : "wide"]);
    if (gone === 1) g.visible = false;
    piece.light.value = ease(fly, 0.05, 0.6) * (1 - ease(aside, 0, 0.3));
    piece.shine(this.#group);
  }
  #near({ piece, land }: Story) {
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
    return { at, turn, size: ((land?.nearer ?? 1) * (up ? NEARS.up : NEARS.wide)) / piece.size };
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
    d.turn = -this.#gaze.lon;
    d.ring = 1 - ease(this.#gaze.zoom, 1.02, 1.3);
    d.show = ease(this.#look, 0.7, 1) * (1 - open) * (this.#story?.far ? 0 : 1);
    d.mark = [x, y];
    const tour = this.#look === 1 && !this.#story?.home && this.#story && this.#story.open > OPENS - 0.3;
    const signs = (tour && this.#story?.tour?.signs()) || [];
    this.#spots = signs.filter((s) => !s.tells).map(({ id, spot }) => ({ id, spot: page(spot.clone()) }));
    this.signs = signs.map(({ at, spot: _, ...sign }) => {
      const [x, y] = page(at);
      return { ...sign, x, y };
    });
    this.#o.onDial(d);

    if (this.#own && this.#time > this.#own.until) this.#own = null;
    const says = this.#look > 0.5 && this.#on ? this.#words : null;
    const key = says ? JSON.stringify(says) : "";
    if (key === this.#says) return;
    this.#says = key;
    this.#o.onSays(says);
  }
  /** What is said as long as its landscape isn't here. */
  #meanwhile(s: Story): string {
    if (s.view || !s.land?.landscape || s.t < UP.end) return "";
    if (s.missing || this.#paintings.state === "away") return " הנוף שלה יגיע כשיהיה אינטרנט.";
    return " הנוף שלה בדרך לכאן.";
  }
  get #words(): GlobeSays {
    const s = this.#story;
    const { zoom, most } = this.#gaze;
    const near = zoom < 1.02 ? "far" : zoom > most * 0.98 ? "close" : "some";
    if (s?.far && !s.home) {
      const told = s.tour?.says;
      const guess = this.#guess;
      if (told && guess) {
        const asks = {
          id: `${guess.pair?.small.id} ${guess.pair?.large.id}`,
          missed: false,
          hints: +guess.hinted,
        };
        return { ...told, act: "guess", amount: guess.amount, near, asks };
      }
      if (told) return { ...told, act: "back", to: s.country.name, near };
      const fact = s.t > UP.lift + 2.2 || (s.t > UP.lift && this.#o.calm) ? (s.land?.fact ?? "") : "";
      const text = fact && `${fact}${this.#meanwhile(s)}`;
      return { name: s.country.name, text, act: "back", near };
    }
    if (s?.far) return { name: s.country.name, text: "", act: "back", near };
    const { now, page } = this.#example;
    if (now) {
      const { name } = now.country;
      const says = [
        { name: `איפה ${name}?`, text: `קודם היבשת. ${now.land.find[0]}.` },
        { name: "מתקרבים, ומחפשים שכנים וים", text: `${name}: ${now.land.find[1]}.` },
        { name: `✓ הנה ${name}`, text: "מצאנו אותה לפי היבשת, ואז לפי מה שלידה." },
      ][now.step];
      return { name: says?.name ?? "", text: says?.text ?? "", act: "choose", near, example: page };
    }
    const wanted = this.#wanted;
    // A small country is hardly seen from afar. That one has to come near says nothing about where it is.
    const tiny = wanted && sizeOf(wanted) < TINY && sizeOf(wanted) * this.#gaze.scale < CROWD.small;
    const says = this.#own ?? {
      name: wanted ? `איפה ${wanted.said}?` : "לאיזו מדינה עכשיו?",
      text: [
        this.#hints ? `${this.#land(wanted)?.find[this.#hints - 1]}.` : "",
        tiny ? "היא קטנה, אז כדאי להתקרב." : "",
      ]
        .filter(Boolean)
        .join(" "),
    };
    const asks = wanted && {
      id: wanted.id,
      missed: this.#missed > 0,
      hints: this.#hints,
      more: this.#hints < HINTS,
      example: true,
      easier: this.#missed >= HARD && !!this.#larger,
    };
    return { name: says.name, text: says.text, act: "choose", near, asks };
  }

  /** Over the picture of the street, or in its place: the landscape, with the globe and whoever stands before it. */
  draw(gl: T.WebGLRenderer, camera: T.PerspectiveCamera, guests: T.Object3D[]) {
    const s = this.#story;
    const share = this.#waves;
    if (this.#fills) {
      const all = [this.#group, ...(s ? [s.piece.group, s.piece.beam] : [])];
      const homes = all.map((o) => o.parent);
      this.#alone.add(...all);
      gl.render(this.#alone, camera);
      all.forEach((o, i) => {
        homes[i]?.add(o);
      });
      return;
    }
    if (!s?.view || share <= 0) return;
    if (share < 1) this.#wave.keep(gl);
    s.view.step(this.#o.calm ? 0 : this.#time);
    const all = [this.#group, s.piece.group, s.piece.beam, ...guests];
    const homes = all.map((o) => o.parent);
    s.view.guests.add(...all);
    const aside = (s.tour?.aside ?? 0) * ASIDE[this.#upright ? "up" : "wide"];
    s.view.slide(aside);
    this.#group.position.addScaledVector(RIGHT, aside);
    gl.render(s.view.scene, camera);
    this.#group.position.copy(MIDDLE);
    all.forEach((o, i) => {
      homes[i]?.add(o);
    });
    if (share < 1) this.#wave.draw(gl, share, new T.Vector3(MIDDLE.x, 0.2, MIDDLE.z), camera);
  }
  dispose() {
    if (this.#dead) return;
    this.#dead = true;
    this.#story?.tour?.dispose();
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
    this.#lines.dispose();
    this.#names.dispose();
    this.#blank.dispose();
    this.#wave.dispose();
    this.#pictures.dispose();
    this.#held.dispose();
  }
}
/** How large a country is when it has come near, in metres, whatever its size on the globe. */
const NEARS = { up: 4.2, wide: 4.3 };
