import * as T from "three";
import { MIDDLE, place, R } from "./ball";
import { type LonLat, lonLat } from "./earth";
import { RIGHT, stand } from "./eye";

const RAD = Math.PI / 180;
const clamp = T.MathUtils.clamp;
const half = (deg: number) => ((((deg + 180) % 360) + 360) % 360) - 180;
/** As far north and south as one can look: nearly over the poles, where no direction is left. */
const SOUTH = -84;
const NORTH = 84;
/** What is in the middle when nobody has turned it yet, and how far its north leans to the right there, like the earth. */
export const REST = -9;
const LEANS = 22.5;
/** The closest look: so many pixels of the page for one degree. There Israel is as high as a finger is long. */
const CLOSEST = 34;
/** Beside the edge of the globe a small step of a finger would be half the earth: there it only goes along. */
const EDGE = 0.34;
/** Turned by a finger it goes on by itself: how fast that ends, and how slow is standing still, in degrees of the page. */
const SLOWS = 3.2;
const STILL = 1.5;
/** How fast it goes to where it is told to. */
const GLIDES = 4.2;
/** How long back one looks for how fast a finger went, in seconds. */
const LATELY = 0.09;

export interface Goal {
  lon: number;
  lat: number;
  zoom: number;
}

/**
 * How one looks at the globe: which point of it is in the middle of the picture, at the mark, and how near one is. A finger
 * holds a point of the land, and that point stays under it while it moves, and between two fingers that go apart.
 * It knows nothing of countries and draws nothing.
 */
export class Gaze {
  lon = 0;
  lat = REST;
  /** 1: the whole globe. 2: everything is twice as large in the middle. */
  zoom = 1;
  /** Less motion: it is at once where it goes. */
  readonly #calm: boolean;
  /** Where it goes by itself. */
  #goal: Goal | null = null;
  /** Which zoom it goes to around a point of the page that keeps its land. */
  #pull: { zoom: number; x: number; y: number; land: LonLat | null } | null = null;
  /** How fast it goes on by itself, in degrees a second. */
  #speed: [lon: number, lat: number] = [0, 0];
  /** The land under the finger. */
  #held: LonLat | null = null;
  #last: [x: number, y: number] = [0, 0];
  #trail: { t: number; lon: number; lat: number; x: number; y: number }[] = [];
  /**
   * How far the globe stands up straight, from 0 to 1. It leans like the earth until someone takes it in hand. Then north
   * is up, or a finger that only goes to the side again and again would end at a pole.
   */
  #straight = 0;

  /** The eye with the whole globe before it, and the size of the picture on the page. */
  readonly #base = new T.PerspectiveCamera();
  readonly #eye = new T.PerspectiveCamera();
  #size: [w: number, h: number] = [0, 0];
  /** From the middle of the globe to the eye, and up in the picture. */
  readonly #out = new T.Vector3(0, 0, 1);
  readonly #up = new T.Vector3(0, 1, 0);
  #high = 1;
  /** Pixels of the page for a degree in the middle, with the whole globe before one. */
  #each = 1;

  constructor(calm = false) {
    this.#calm = calm;
    this.fit(360, 780);
  }
  /** The size of the picture on the page. */
  fit(w: number, h: number) {
    if (!w || !h || (w === this.#size[0] && h === this.#size[1])) return;
    this.#size = [w, h];
    const eye = this.#base;
    stand(eye, w / h, 0, 0);
    this.#out.copy(eye.position).sub(MIDDLE);
    this.#high = this.#out.length() - R;
    this.#out.normalize();
    this.#up.copy(this.#out).cross(RIGHT).normalize();
    this.#each = ((R * RAD) / this.#high) * (h / 2 / Math.tan((eye.fov * RAD) / 2));
    this.zoom = clamp(this.zoom, 1, this.most);
  }
  /** How much nearer one can come. The closest look is the same on every screen. */
  get most(): number {
    return Math.max(4, CLOSEST / this.#each);
  }
  /** Pixels of the page for a degree in the middle now. */
  get scale(): number {
    return this.#each * this.zoom;
  }
  /** A finger has left it, and it still turns so much that one sees it. */
  get moves(): boolean {
    return Math.hypot(...this.#speed) * this.scale > 30;
  }
  get at(): LonLat {
    return [half(this.lon), this.lat];
  }

  /** Brings an eye that stands before the whole globe as near as one is now. */
  nearer(eye: T.PerspectiveCamera) {
    if (this.zoom === 1) return;
    const out = eye.position.clone().sub(MIDDLE);
    const far = out.length();
    eye.position.copy(MIDDLE).addScaledVector(out, (R + (far - R) / this.zoom) / far);
    eye.updateMatrixWorld(true);
  }

  // ---- How the globe is turned for that

  /** How far north leans to the right. Over the poles there is none. */
  #lean(lat: number): number {
    const poles = 1 - T.MathUtils.smoothstep(Math.abs(lat), 48, 78);
    return LEANS * poles * (1 - this.#straight) * RAD;
  }
  /** Which way east and north are in the picture, for the point in the middle. */
  #sides(lat: number): [east: T.Vector3, north: T.Vector3] {
    const a = this.#lean(lat);
    const [c, s] = [Math.cos(a), Math.sin(a)];
    return [
      RIGHT.clone().multiplyScalar(c).addScaledVector(this.#up, -s),
      this.#up.clone().multiplyScalar(c).addScaledVector(RIGHT, s),
    ];
  }
  /** How the globe is turned. */
  get turn(): T.Quaternion {
    const [east, north] = this.#sides(this.lat);
    const [lon, lat] = [this.lon * RAD, this.lat * RAD];
    const own = new T.Matrix4().makeBasis(
      new T.Vector3(Math.cos(lon), 0, -Math.sin(lon)),
      new T.Vector3(-Math.sin(lat) * Math.sin(lon), Math.cos(lat), -Math.sin(lat) * Math.cos(lon)),
      place([this.lon, this.lat]),
    );
    const now = new T.Matrix4().makeBasis(east, north, this.#out);
    return new T.Quaternion().setFromRotationMatrix(now.multiply(own.transpose()));
  }
  /** Which point would be in the middle if the globe were turned like this. */
  middleOf(turn: T.Quaternion): LonLat {
    const v = this.#out.clone().applyQuaternion(turn.clone().invert());
    return lonLat(v.x, v.y, v.z);
  }
  /** Turns it so that a point of the land is in this direction from the middle of the globe. */
  #bring([lon, lat]: LonLat, to: T.Vector3) {
    for (let i = 0; i < 4; i++) {
      const [east, north] = this.#sides(this.lat);
      const [a, b, c] = [to.dot(east), to.dot(north), to.dot(this.#out)];
      const long = Math.hypot(b, c);
      const off = Math.atan2(b, c);
      const s = Math.asin(clamp(Math.sin(lat * RAD) / (long || 1), -1, 1));
      // There are two ways to turn it. The one that is less far is meant.
      const [one, two] = [s - off, Math.PI - s - off].map((q) => half(q / RAD)) as [number, number];
      this.lat = clamp(Math.abs(one - this.lat) <= Math.abs(two - this.lat) ? one : two, SOUTH, NORTH);
      const q = this.lat * RAD;
      const aside = Math.atan2(a, c * Math.cos(q) - b * Math.sin(q)) / RAD;
      this.lon += half(lon - aside - this.lon);
    }
  }
  /** Where a point of the page lies on the globe, as a direction from its middle. `fair`: not on its edge. */
  #under(x: number, y: number, fair = true): T.Vector3 | null {
    const [w, h] = this.#size;
    const eye = this.#eye.copy(this.#base, false);
    this.nearer(eye);
    eye.updateMatrixWorld(true);
    const ray = new T.Vector3((x / w) * 2 - 1, 1 - (y / h) * 2, 0.5)
      .unproject(eye)
      .sub(eye.position)
      .normalize();
    const hit = new T.Ray(eye.position, ray).intersectSphere(new T.Sphere(MIDDLE, R), new T.Vector3());
    if (!hit) return null;
    hit.sub(MIDDLE).divideScalar(R);
    return !fair || -ray.dot(hit) > EDGE ? hit : null;
  }
  /** What lies under a point of the page, or null beside the globe. */
  land(x: number, y: number, fair = false): LonLat | null {
    const hit = this.#under(x, y, fair)?.applyQuaternion(this.turn.invert());
    return hit ? lonLat(hit.x, hit.y, hit.z) : null;
  }
  /** Where a point of the land is on the page, in pixels, and whether one sees it: it isn't on the other side. */
  page(at: LonLat): { x: number; y: number; seen: boolean } {
    const eye = this.#eye.copy(this.#base, false);
    this.nearer(eye);
    const n = place(at).applyQuaternion(this.turn);
    const p = MIDDLE.clone().addScaledVector(n, R);
    const seen = eye.position.clone().sub(p).normalize().dot(n) > 0.12;
    p.project(eye);
    const [w, h] = this.#size;
    return { x: (p.x * 0.5 + 0.5) * w, y: (0.5 - p.y * 0.5) * h, seen };
  }
  /** Nothing but the globe is in the picture. */
  get fills(): boolean {
    if (this.scale < 7) return false;
    const [w, h] = this.#size;
    return [
      [0, 0],
      [w, 0],
      [0, h],
      [w, h],
    ].every(([x = 0, y = 0]) => this.#under(x, y, false));
  }

  // ---- Fingers

  /** A finger is there now, or the middle between two. */
  grab(x: number, y: number) {
    this.stop();
    this.#free = false;
    this.#held = this.land(x, y, true);
    this.#last = [x, y];
    this.#trail = [];
  }
  /** It moved to there, and the land goes with it. `t`: when, in seconds. */
  drag(x: number, y: number, t: number) {
    const to = this.#held && this.#under(x, y);
    if (this.#held && to) {
      const was = this.#held;
      this.#bring(was, to);
      // Where the globe ends it doesn't turn any further, and the finger holds what is under it then.
      if (this.lat === SOUTH || this.lat === NORTH) this.#held = this.land(x, y, true);
    } else {
      const a = this.#lean(this.lat);
      const [dx, dy] = [x - this.#last[0], y - this.#last[1]];
      const [east, north] = [-dx * Math.cos(a) - dy * Math.sin(a), dy * Math.cos(a) - dx * Math.sin(a)];
      this.lon += east / this.scale / Math.max(0.25, Math.cos(this.lat * RAD));
      this.lat = clamp(this.lat + north / this.scale, SOUTH, NORTH);
      this.#held = this.land(x, y, true);
    }
    this.#last = [x, y];
    this.#trail.push({ t, lon: this.lon, lat: this.lat, x, y });
    this.#trail = this.#trail.filter((p) => t - p.t <= LATELY);
  }
  /** Two fingers went apart or together: so many times as far, around the point between them. */
  pinch(x: number, y: number, by: number, t: number) {
    this.zoom = clamp(this.zoom * by, 1, this.most);
    this.drag(x, y, t);
    // Two fingers that leave don't throw the globe.
    this.#trail = [];
  }
  /** The finger left. The globe goes on for a little, unless the finger had stopped before. */
  let(t: number) {
    const [first, last] = [this.#trail[0], this.#trail[this.#trail.length - 1]];
    this.#held = null;
    this.#trail = [];
    if (!first || !last || t - last.t > LATELY) return;
    const gone = last.t - first.t;
    if (gone < 0.012 || this.#calm) return;
    // Whoever turns it to the side wants it to go round.
    const level = Math.abs(last.x - first.x) > 1.7 * Math.abs(last.y - first.y);
    this.#speed = [(last.lon - first.lon) / gone, level ? 0 : (last.lat - first.lat) / gone];
    if (Math.hypot(...this.#speed) * this.scale < 60) this.#speed = [0, 0];
  }
  /** Stands still where it is. */
  stop() {
    this.#speed = [0, 0];
    this.#goal = this.#pull = null;
  }

  // ---- Without a finger on it

  /** It goes there by itself. What isn't named stays. */
  go(to: Partial<Goal>) {
    const now = this.#goal ?? { lon: this.lon, lat: this.lat, zoom: this.zoom };
    this.stop();
    const lon = to.lon === undefined ? now.lon : this.lon + half(to.lon - this.lon);
    this.#goal = {
      lon,
      lat: clamp(to.lat ?? now.lat, SOUTH, NORTH),
      zoom: clamp(to.zoom ?? now.zoom, 1, this.most),
    };
  }
  /** It is turned by so many degrees at once, or one step after the other. */
  by(lon: number, lat: number, slowly = false) {
    const now = this.#goal ?? this;
    if (slowly) {
      // More than half a turn may be meant, so this isn't the shorter way round.
      const goal = { lon: now.lon + lon, lat: clamp(now.lat + lat, SOUTH, NORTH), zoom: now.zoom };
      this.stop();
      this.#goal = goal;
      return;
    }
    this.stop();
    this.lon += lon;
    this.lat = clamp(this.lat + lat, SOUTH, NORTH);
  }
  /** Nearer or further: so many times, around a point of the page, or around the middle. */
  come(by: number, x?: number, y?: number) {
    const from = this.#pull?.zoom ?? this.#goal?.zoom ?? this.zoom;
    const zoom = clamp(from * by, 1, this.most);
    if (x === undefined || y === undefined) return this.go({ zoom });
    const old = this.#pull;
    const same = old && Math.hypot(old.x - x, old.y - y) < 3;
    this.stop();
    this.#pull = { zoom, x, y, land: same ? old.land : this.land(x, y, true) };
  }
  set(lon: number, lat: number, zoom = 1) {
    this.stop();
    Object.assign(this, { lon, lat, zoom });
    this.#straight = 0;
  }
  /** Nobody has it in hand any more: it leans again. */
  rest() {
    this.#free = true;
  }
  #free = true;

  /** One picture on. */
  step(dt: number) {
    const straight = this.#free && this.zoom < 1.3 ? 0 : 1;
    if (this.#straight !== straight) {
      const now = this.#straight + (straight - this.#straight) * (this.#calm ? 1 : 1 - Math.exp(-dt * 5));
      this.#straight = Math.abs(straight - now) < 1e-3 ? straight : now;
      const to = this.#held && this.#under(...this.#last);
      if (this.#held && to) this.#bring(this.#held, to);
    }
    const k = this.#calm ? 1 : 1 - Math.exp(-dt * GLIDES);
    // What is twice as near is the same step everywhere, near and far.
    const nearer = (to: number) => {
      const z = this.zoom * (to / this.zoom) ** k;
      this.zoom = Math.abs(Math.log(to / z)) < 0.002 ? to : z;
      return this.zoom === to;
    };
    const [goal, pull] = [this.#goal, this.#pull];
    if (goal) {
      const there = nearer(goal.zoom);
      this.lon += (goal.lon - this.lon) * k;
      this.lat += (goal.lat - this.lat) * k;
      const off = Math.hypot(goal.lon - this.lon, goal.lat - this.lat) * this.scale;
      if (!there || off > 0.15) return;
      this.lon = goal.lon;
      this.lat = goal.lat;
      this.#goal = null;
    } else if (pull) {
      const there = nearer(pull.zoom);
      const to = pull.land && this.#under(pull.x, pull.y);
      if (pull.land && to) this.#bring(pull.land, to);
      if (there) this.#pull = null;
    } else if (this.#speed[0] || this.#speed[1]) {
      this.lon += this.#speed[0] * dt;
      const lat = this.lat + this.#speed[1] * dt;
      this.lat = clamp(lat, SOUTH, NORTH);
      const less = Math.exp(-dt * SLOWS);
      this.#speed = [this.#speed[0] * less, lat === this.lat ? this.#speed[1] * less : 0];
      if (Math.hypot(...this.#speed) * this.zoom < STILL) this.#speed = [0, 0];
    }
  }
}
