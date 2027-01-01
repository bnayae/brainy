import * as T from "three";
import { Circles, RADIUS } from "../../../street/circles";
import type { Country } from "../earth";
import { SIDE } from "../eye";
import { kmOf } from "../size";
import { boxOf, deep, type Fit, finish, fitting, flat, type Point, type Shape } from "./fit";
import { Guess, KNOWN, MANY, WITH } from "./guess";
import type { Sign, Site } from "./index";
import { Copies, FLIES, type Flight, flightsOf, nameOf, Sheet, SMALL } from "./sheet";

/** In steps of the picture, for an upright one and for one on its side: see lands.ts. */
const PLACES = {
  up: {
    /** Where the large one hangs, and how much room there is for it. */
    sheet: { x: 0, y: 254, wide: 318, high: 196 },
    /** Where the small one stands on the ground, and how large it may be. */
    small: { x: -130, y: 566, wide: 130, high: 120, room: 78, past: -44 },
    /** Where one chooses: the first is on the left. */
    row: { x: [-34, 50, 134], y: 556, wide: 66, high: 60 },
    /** At the country: the way to it, a country lying in another one. */
    door: { x: 34, y: 558, wide: 92, high: 66 },
  },
  wide: {
    sheet: { x: 24, y: 158, wide: 420, high: 148 },
    small: { x: -190, y: 322, wide: 112, high: 104, room: 90, past: -84 },
    row: { x: [-16, 92, 200], y: 322, wide: 66, high: 50 },
    door: { x: 24, y: 322, wide: 78, high: 50 },
  },
} as const;
/** How far a country is from being there to being gone, in seconds. */
const COMES = 0.7;
/** One stands in a circle for so long until it counts. */
const STAYS = 0.28;
/** The large one is drawn again after so many seconds at the soonest. */
const AGAIN = 0.1;
/** How many milliseconds of a picture the cutting may take. */
const WORKS = 5;
const ease = (k: number) => k * k * (3 - 2 * k);
const over = (k: number) => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;
const halves = (name: string) => {
  const [first = name, ...rest] = name.split(" ");
  return rest.length ? { name: first, more: rest.join(" ") } : { name };
};
/** So large that it just fits into this room, in steps for a kilometre. */
const fits = ({ rings }: Shape, wide: number, high: number) => {
  const [w, e, s, n] = boxOf(rings);
  return Math.min(wide / (e - w), high / (n - s));
};

/** One sheet, where it is, and whether it comes or goes. */
interface Shown {
  sheet: Sheet;
  /** Its middle in the picture, or its foot when it stands on the ground. */
  at: Point;
  foot: boolean;
  /** How far behind the globe. */
  behind: number;
  k: number;
  leaves: boolean;
}

/** How large a country is, next to others: what one sees while one chooses, guesses, and sees them fly. */
export class Compare {
  readonly guess: Guess;
  readonly #site: Site;
  readonly #group = new T.Group();
  readonly #circles = new Circles(
    { inked: false, line: "#fff3d6", fill: ["#ffd98a"], wear: 0.3 },
    "#ffb84a",
    MANY,
    false,
  );
  /** Everything that hangs or stands there now, by what it is. */
  readonly #shown = new Map<string, Shown>();
  readonly #shapes = new Map<string, Shape>();
  /** The cutting goes on while one thinks. */
  #work: Generator<void, Fit> | null = null;
  #fit: Fit | null = null;
  #flights: Flight[] = [];
  #copies: Copies | null = null;
  #time = -1;
  #in = new Set<string>();
  #painted: ReadonlySet<string> = new Set();
  #due = false;
  #drawn = 0;
  /** One is at it, or it only leads there. */
  #open = false;
  #leads = false;
  #stays = 0;
  #inside = -1;
  /** Where the player was in the picture before. */
  #was: Point = [0, 0];
  /** For which question everything is laid out. */
  #laid = "";

  constructor(site: Site, guess?: Guess) {
    this.#site = site;
    this.guess = guess ?? new Guess(site.country, site.earth);
    this.#group.add(this.#circles.group);
    site.view.scene.add(this.#group);
    for (let i = 0; i < MANY; i++) {
      this.#circles.size(i, site.up ? 0.72 : 0.86);
      this.#circles.show(i, false, true);
    }
    // Whoever turned the phone in the middle of it sees the end.
    if (this.guess.phase === "fill") this.guess.filled();
  }
  get #p() {
    return PLACES[this.#site.up ? "up" : "wide"];
  }
  #shape(c: Country): Shape {
    let shape = this.#shapes.get(c.id);
    if (!shape) {
      shape = flat(c);
      this.#shapes.set(c.id, shape);
    }
    return shape;
  }
  /** Where a point of the picture touches the ground. */
  #ground(x: number, y: number) {
    const { view } = this.#site;
    const [a] = view.point(x, y, 0);
    const [b] = view.point(x, y, -6);
    const t = a.y / (a.y - b.y);
    return { at: a.clone().lerp(b, t), behind: -6 * t };
  }
  get #row() {
    const { row } = this.#p;
    return this.guess.choices.map((country, i) => ({ country, at: [row.x[i] ?? 0, row.y] as Point }));
  }

  // ---- What the globe asks

  show(what: "open" | "leads" | null) {
    this.#open = what === "open";
    this.#leads = what === "leads";
  }
  /** Where the thing is that leads there, and where its name stands. */
  get door(): { at: T.Vector3; spot: T.Vector3 } {
    const { x, y, high } = this.#p.door;
    const { behind } = this.#ground(x, y);
    const { view } = this.#site;
    return { at: view.point(x, y + 2, behind)[0], spot: view.point(x, y - high / 2, behind)[0] };
  }
  /** Another one into which this one goes a few times. */
  get #host(): Country {
    const own = kmOf(this.#site.country);
    const off = (c: Country) => Math.abs(Math.log(kmOf(c) / own / 5));
    return this.#site.earth
      .filter((c) => KNOWN.includes(c.id) && kmOf(c) > own)
      .reduce((a, b) => (off(b) < off(a) ? b : a), this.#site.country);
  }
  /** Whoever stands here is still at it. */
  near(x: number, z: number): boolean {
    if (!this.#open) return false;
    const all = this.#p.row.x.map((a) => this.#ground(a, this.#p.row.y).at);
    return all.some((p, i) => {
      const q = all[i + 1] ?? p;
      const [u, v] = [q.x - p.x, q.z - p.z];
      const t = T.MathUtils.clamp(((x - p.x) * u + (z - p.z) * v) / (u * u + v * v || 1), 0, 1);
      return Math.hypot(p.x + u * t - x, p.z + v * t - z) < 2.1;
    });
  }
  /** The middles of the circles on the ground. */
  get spots(): [x: number, z: number][] {
    return this.#p.row.x.map((a) => {
      const { at } = this.#ground(a, this.#p.row.y);
      return [at.x, at.z];
    });
  }
  choose(id: string): boolean {
    return this.#open && this.guess.choose(id);
  }
  /** One of them goes in already, so that one sees how large it is there. */
  hint() {
    const { guess } = this;
    if (guess.phase !== "guess" || guess.hinted) return;
    guess.hinted = true;
    if (!this.#fit) this.#cut(true);
    this.#time = 0;
  }
  done() {
    const { guess } = this;
    if (guess.phase !== "guess") return;
    guess.done();
    if (!this.#fit) this.#cut(true);
    // The one that came as a hint stays where it is.
    this.#time = guess.hinted ? (this.#flights[1]?.at ?? this.#time) : 0;
  }
  signs(): (Sign & { spot: T.Vector3 })[] {
    if (!this.#open) return [];
    const { view } = this.#site;
    const { guess } = this;
    const quiet = { next: false, now: false };
    const name = (at: Point, low: number) => {
      const { behind } = this.#ground(at[0], at[1]);
      return view.point(at[0], at[1] + low, behind)[0];
    };
    // A name comes when what it names is there.
    const there = (id: string) => (this.#shown.get(id)?.k ?? 0) > 0.4;
    const all: (Sign & { spot: T.Vector3 })[] = this.#row
      .filter(({ country }) => there(WITH + country.id))
      .map(({ country, at }) => ({
        ...quiet,
        id: WITH + country.id,
        // In an upright picture a name of two words takes two lines, so that it has room beside the others.
        ...(this.#site.up ? halves(country.name) : { name: country.name }),
        at: name(at, 2),
        spot: name(at, -26),
      }));
    const { pair, phase } = guess;
    const { sheet, small } = this.#p;
    const large = this.#shown.get("large");
    if (pair && phase !== "choose" && large && there("large")) {
      const low = view.point(sheet.x, sheet.y + large.sheet.high / 2 + 8, 0)[0];
      all.push({ ...quiet, id: "large", name: pair.large.name, tells: true, at: low, spot: low });
      const stands = this.#shown.get("small");
      if (stands && phase !== "told") {
        const at = name([stands.at[0], small.y], 2);
        all.push({ ...quiet, id: "small", name: pair.small.name, tells: true, at, spot: at });
      }
    }
    return all;
  }

  // ---- One picture after another

  #cut(now = false) {
    const { pair } = this.guess;
    if (!pair || this.#fit) return;
    this.#work ??= fitting(this.#shape(pair.large), pair);
    let fit: Fit | undefined;
    if (now) fit = finish(this.#work);
    else {
      const from = performance.now();
      while (!fit && performance.now() - from < WORKS) {
        const { done, value } = this.#work.next();
        if (done) fit = value;
      }
    }
    if (!fit) return;
    this.#work = null;
    this.#fit = fit;
    this.#flights = flightsOf(fit);
    const large = this.#shown.get("large");
    if (!large) return;
    this.#copies?.dispose();
    this.#copies = new Copies(this.#shape(pair.small), large.sheet, this.#shape(pair.large), fit);
    this.#group.add(this.#copies.mesh);
  }
  #put(name: string, sheet: Sheet, at: Point, foot: boolean, behind = foot ? this.#ground(...at).behind : 0) {
    this.#shown.set(name, { sheet, at, foot, behind, k: 0, leaves: false });
    this.#group.add(sheet.mesh);
  }
  /** Lets go of what isn't asked for any more, and brings what is. */
  #lay() {
    const { guess } = this;
    const { pair, phase } = guess;
    const key = this.#open
      ? `${phase === "fill" ? "guess" : phase} ${pair?.small.id} ${pair?.large.id} ${guess.choices.map((c) => c.id)}`
      : this.#leads
        ? "leads"
        : "gone";
    if (key === this.#laid) return;
    this.#laid = key;
    const { sheet, small, row } = this.#p;
    const stays = phase === "told" && this.#shown.has("large");
    for (const [name, one] of [...this.#shown]) {
      if (stays && name === "large") continue;
      this.#shown.delete(name);
      one.leaves = true;
      this.#shown.set(`${name} ${this.#left++}`, one);
    }
    if (!stays) {
      this.#copies?.dispose();
      this.#copies = this.#work = this.#fit = null;
      this.#time = -1;
      this.#in.clear();
      this.#painted = new Set();
      this.#due = false;
    }
    if (this.#leads) {
      const { door } = this.#p;
      const [host, own] = [this.#shape(this.#host), this.#shape(this.#site.country)];
      const scale = fits(host, door.wide, door.high);
      const large = new Sheet(host, scale);
      this.#put("host", large, [door.x, door.y], true);
      const one = new Sheet(own, scale, SMALL);
      const [x, y] = large.at(deep(host.rings));
      if (host !== own)
        this.#put(
          "own",
          one,
          [door.x + x, door.y - large.high / 2 - y + one.high / 2],
          true,
          this.#ground(door.x, door.y).behind - 0.05,
        );
      else one.dispose();
    }
    if (!this.#open) return;
    if (!pair || phase === "choose") {
      const shape = this.#shape(this.#site.country);
      this.#put("large", new Sheet(shape, fits(shape, sheet.wide, sheet.high)), [sheet.x, sheet.y], false);
    } else if (!stays) {
      const [a, b] = [this.#shape(pair.small), this.#shape(pair.large)];
      // Both are as large as they are next to each other, so the small one says how large the other may be.
      const scale = Math.min(fits(b, sheet.wide, sheet.high), fits(a, small.wide, small.high));
      this.#put("large", new Sheet(b, scale), [sheet.x, sheet.y], false);
      const one = new Sheet(a, scale, SMALL);
      // Before whoever stands there, or behind them where there is more room for a large one.
      const x = one.wide > small.room ? small.past + one.wide / 2 : small.x;
      if (phase !== "told") this.#put("small", one, [x, small.y], true);
      else one.dispose();
    }
    for (const { country, at } of this.#row) {
      const shape = this.#shape(country);
      this.#put(WITH + country.id, new Sheet(shape, fits(shape, row.wide, row.high)), at, true);
    }
    // Here it was turned round, and everything is in already.
    if (phase === "told" && !stays) {
      this.#cut(true);
      this.#fit?.cells.forEach((_, i) => {
        this.#in.add(nameOf(i));
      });
      if (this.#fit) this.#shown.get("large")?.sheet.draw(this.#fit, this.#in);
    }
  }
  #left = 0;
  /** `x` and `z`: where the player is. */
  step(dt: number, time: number, x?: number, z?: number) {
    const { view, calm } = this.#site;
    this.#lay();
    if (!this.#open && !this.#shown.size) {
      this.#group.visible = false;
      return;
    }
    this.#group.visible = true;
    for (const [name, one] of this.#shown) {
      const way = one.leaves ? -1.8 : 1;
      one.k = calm ? (one.leaves ? 0 : 1) : T.MathUtils.clamp(one.k + (way * dt) / COMES, 0, 1);
      if (one.leaves && !one.k) {
        one.sheet.dispose();
        this.#shown.delete(name);
        continue;
      }
      const { sheet, at, foot, behind } = one;
      const size = one.leaves ? ease(one.k) : Math.max(0.01, over(one.k));
      const sways = foot || calm ? 0 : Math.sin(time * 1.1) * 1.6;
      const [p, unit] = view.point(at[0], at[1] - (foot ? (sheet.high / 2) * size + 4 : sways), behind);
      sheet.mesh.position.copy(p);
      sheet.mesh.rotation.y = SIDE;
      sheet.mesh.scale.setScalar(unit * size);
      sheet.much = Math.min(1, one.k * 2.2);
    }
    this.#walks(dt, x, z);
    this.#fly(dt);
  }
  /** The circles on the ground: whoever walks into one has chosen it. */
  #walks(dt: number, x?: number, z?: number) {
    const row = this.#row;
    const spots = this.#p.row.x.map((a) => this.#ground(a, this.#p.row.y).at);
    const at = spots.findIndex(
      (p) => x !== undefined && z !== undefined && Math.hypot(p.x - x, p.z - z) < RADIUS * 0.8,
    );
    const inside = this.#open && row.length ? at : -1;
    spots.forEach((p, i) => {
      this.#circles.place(i, p.x, p.z);
      this.#circles.show(i, this.#open && i < row.length);
    });
    this.#circles.step(dt, inside, this.#site.calm);
    // Whoever stands in one when they come first has to choose it again.
    if (inside !== this.#inside) this.#stays = this.#inside === -2 ? -1e9 : 0;
    this.#inside = row.length && this.#open ? inside : -2;
    // Whoever only runs through one on the way to another hasn't chosen it.
    const [a, b] = this.#was;
    const stands = Math.hypot((x ?? a) - a, (z ?? b) - b) < 0.7 * dt;
    this.#was = [x ?? a, z ?? b];
    if (inside < 0) return;
    this.#stays = stands ? this.#stays + dt : Math.min(0, this.#stays);
    const country = row[inside]?.country;
    if (this.#stays > STAYS && country && this.choose(WITH + country.id)) this.#site.sound?.("tap");
  }
  #fly(dt: number) {
    const { guess } = this;
    const { calm, sound } = this.#site;
    if (guess.phase === "guess" && (this.#shown.get("large")?.k ?? 0) === 1) this.#cut();
    const large = this.#shown.get("large");
    const fit = this.#fit;
    if (!fit || !large || !this.#copies || this.#time < 0) return;
    const fills = guess.phase === "fill";
    const all = fills ? this.#flights : this.#flights.slice(0, 1);
    this.#time = calm && dt ? 1e3 : this.#time + dt;
    const before = this.#in.size;
    for (const f of all)
      if (this.#time >= f.at + FLIES) {
        this.#in.add(nameOf(f.cell, f.inner));
        const { inner } = fit.cells[f.cell] ?? { inner: [] };
        if (inner.every((_, j) => this.#in.has(nameOf(f.cell, j)))) this.#in.add(nameOf(f.cell));
      }
    // Ten that come at once are drawn a few times, and not ten.
    if (this.#in.size !== before) this.#due = true;
    this.#drawn += dt;
    const last = this.#flights[this.#flights.length - 1];
    const end = this.#time > (last?.at ?? 0) + FLIES;
    if (this.#due && (this.#drawn > AGAIN || end || calm)) {
      [this.#due, this.#drawn] = [false, 0];
      large.sheet.draw(fit, this.#in);
      this.#painted = new Set(this.#in);
      sound?.("place");
    }
    const stands = this.#shown.get("small");
    const { sheet } = this.#p;
    const from: Point = stands
      ? [stands.at[0] - sheet.x, sheet.y - stands.at[1] + stands.sheet.high / 2]
      : [0, -300];
    // One that has come waits in its place until the sheet is drawn with it.
    const flies = all.filter((f) => !this.#painted.has(nameOf(f.cell, f.inner)));
    this.#copies.fly(flies, this.#time, from);
    this.#copies.mesh.position.copy(large.sheet.mesh.position);
    this.#copies.mesh.rotation.copy(large.sheet.mesh.rotation);
    this.#copies.mesh.scale.copy(large.sheet.mesh.scale);
    if (fills && this.#time > (last?.at ?? 0) + FLIES + 0.35) {
      guess.filled();
      sound?.("right");
    }
  }
  dispose() {
    for (const { sheet } of this.#shown.values()) sheet.dispose();
    this.#shown.clear();
    this.#copies?.dispose();
    this.#circles.group.removeFromParent();
    this.#circles.dispose();
    this.#group.removeFromParent();
  }
}
