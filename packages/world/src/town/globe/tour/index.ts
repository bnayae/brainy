import * as T from "three";
import { place, R } from "../ball";
import type { Country } from "../earth";
import { BACK, RIGHT, SIDE } from "../eye";
import type { Landscape } from "../landscape";
import type { Piece } from "../piece";
import { Compare } from "./compare";
import { HOME, type Journey, journeys, peopleOf } from "./data";
import type { Guess } from "./guess";
import { type Part, Path } from "./path";
import { APART, Flag, Glow, People, Quipu } from "./things";

/** A name that stands in the landscape. Whoever presses it, or what it names, goes on there. */
export interface Sign {
  id: string;
  name: string;
  /** A second line under it. */
  more?: string;
  /** It only tells. */
  tells?: true;
  /** The one thing to do now, and the one whose words are said. */
  next: boolean;
  now: boolean;
  /** Where it stands in the world: under that point, or beside it. */
  at: T.Vector3;
  beside?: "left" | "right";
  /** It stands over that point, and not under it. */
  over?: true;
}
/** What the tour needs to know of the globe. */
export interface Site {
  view: Landscape;
  piece: Piece;
  up: boolean;
  calm: boolean;
  /** Where the globe stands on the ground. */
  foot: T.Vector3;
  /** Which country it is, and all the others. */
  country: Country;
  earth: readonly Country[];
  sound?(name: "tap" | "right" | "place"): void;
}

const names: Record<Part, string> = {
  flag: "הדגל והבירה",
  proud: "במה גאים כאן?",
  history: "קצת היסטוריה",
  size: "כמה היא גדולה?",
};
/** What is said when a part opens, before anything in it is touched. */
const opens: Partial<Record<Part, { name: string; text: string }>> = {
  proud: { name: "במה גאים כאן?", text: "נוגעים בכל דבר שמסקרן אתכם." },
  history: {
    name: "קצת היסטוריה",
    text: "האינקה קשרו מספרים על חוטים. נוגעים בחוט, וכל חוט מספר על זמן אחר.",
  },
};

/** In steps of the picture, for an upright one and for one on its side: see lands.ts. */
const PLACES = {
  up: {
    /** The flag next to the globe, and when one came to it: its left top corner, and how wide the cloth is. */
    flag: { small: [112, 226, 60], large: [48, 200, 116] },
    /** Who stands at the right end of each row, in metres from the globe to the right, and how near to us. */
    people: { here: 1.35, home: 2.85, near: 3.5 },
    quipu: { top: 232, wide: 300, long: 158, x: 0, small: [122, 470], inside: [10, 470] },
    /** Near which of the things the way to them stands. */
    proud: 90,
    /** How much nearer one comes to what is there, and towards which point. */
    nearer: 1.22,
    to: [0, 440],
  },
  wide: {
    flag: { small: [112, 96, 48], large: [-36, 100, 128] },
    people: { here: 0.1, home: 2.1, near: 0.9 },
    quipu: { top: 112, wide: 340, long: 104, x: 36, small: [128, 244], inside: [60, 244] },
    proud: 190,
    nearer: 1.06,
    to: [0, 200],
  },
} as const;
/** How far behind the globe the things stand: just behind the wall, and for what hangs on it, before it. */
const BEHIND = 6.9;
const BEFORE = 6.1;
/** The cords of a history, the oldest on the right, and two thin ones without a number between them. */
const CORDS = [
  { at: 0.845, long: 1, colour: "#cf4d3b", second: "#8a2a1d" },
  { at: 0.5, long: 1, colour: "#55a09a", second: "#255a56" },
  { at: 0.155, long: 1, colour: "#eeb246", second: "#a06b1f" },
] as const;
const THIN = [
  { at: 0.675, long: 0.62, colour: "#9a79bb", second: "#553d72" },
  { at: 0.325, long: 0.54, colour: "#86ad5b", second: "#476a31" },
] as const;

/** Every value goes to where it should be in about so many seconds. */
const GOES = 0.9;
const soft = (k: number) => k * k * (3 - 2 * k);
const mix = T.MathUtils.lerp;

/** What stands in the landscape to tell about a country. */
class Has {
  readonly journey: Journey;
  readonly flag: Flag;
  readonly here: People;
  readonly home: People;
  readonly quipu: Quipu;
  /** A point of light on the piece, where the capital is. */
  readonly city: T.Mesh;

  constructor(journey: Journey, { up, piece, country }: Site) {
    this.journey = journey;
    const { quipu } = PLACES[up ? "up" : "wide"];
    this.flag = new Flag(country.id);
    this.here = new People(peopleOf(journey.people.millions), "#fbf6ea");
    this.home = new People(peopleOf(HOME.millions), "#ffd257");
    this.quipu = new Quipu(quipu.wide, quipu.long, up ? 300 : 190, [
      ...CORDS.map((c, i) => ({ ...c, knots: journey.history[i]?.knots })),
      ...THIN,
    ]);
    const plain = (colour: string) => new T.Color().setStyle(colour, T.LinearSRGBColorSpace);
    this.city = new T.Mesh(
      new T.SphereGeometry(1, 18, 12),
      new T.MeshBasicMaterial({ color: plain("#fff3b0") }),
    );
    this.city.add(
      new T.Mesh(
        new T.SphereGeometry(1.45, 18, 12),
        new T.MeshBasicMaterial({ side: T.BackSide, color: plain("#7a3a12") }),
      ),
    );
    this.city.position.copy(
      place(journey.capital.at)
        .multiplyScalar(R * 1.012)
        .addScaledVector(piece.up, -R),
    );
    piece.group.add(this.city);
    for (const g of this.all) g.rotation.y = SIDE;
  }
  get all() {
    return [this.flag.group, this.here.group, this.home.group, this.quipu.group];
  }
  dispose() {
    for (const one of [this.flag, this.here, this.home, this.quipu]) one.dispose();
    this.city.removeFromParent();
    this.city.traverse((m) => {
      if (!(m instanceof T.Mesh)) return;
      m.geometry.dispose();
      m.material.dispose();
    });
  }
}

/**
 * What opens after a country was found: its flag and capital, how many people live there, what they are proud of, and a little
 * history. It lives in the landscape of the country, and the globe goes aside for it.
 */
export class Tour {
  readonly path: Path;
  /** How large it is next to others. */
  readonly compare: Compare;
  readonly #site: Site;
  readonly #group = new T.Group();
  /** What there is to tell about it. Not every country has that yet. */
  readonly #has: Has | null;
  readonly #glow = new Glow();
  /** How far each of them is there, from 0 to 1. The flag and the quipu are small first, and large when they are opened. */
  readonly #k = { aside: 0, small: 0, flag: 0, people: 0, gone: 0, hangs: 0, quipu: 0, near: 0 };

  /** `before`: the one that was here until the picture was turned round. It goes on from there. */
  constructor(site: Site, before?: Tour | null) {
    this.#site = site;
    const journey = journeys[site.country.id];
    this.path =
      before?.path ??
      new Path(journey ? ["flag", "proud", "history", "size"] : ["size"], {
        proud: journey?.proud.map((p) => p.id),
        history: journey?.history.map((m) => m.id),
      });
    this.compare = new Compare(site, before?.compare.guess);
    this.#has = journey ? new Has(journey, site) : null;
    if (this.#has) this.#group.add(...this.#has.all);
    this.#group.add(this.#glow.mesh);
    site.view.scene.add(this.#group);
    this.step(0, 0);
  }

  // ---- What the globe asks

  /** How far the globe is gone to the side, and the piece with it, from 0 to 1. */
  get aside(): number {
    return soft(this.#k.aside);
  }
  get gone(): number {
    return soft(this.#k.gone);
  }
  /** How much nearer one looks, and at which point of the picture. */
  get nearer(): { by: number; to: T.Vector3 } | null {
    const k = soft(this.#k.near);
    if (!k) return null;
    const { nearer, to } = this.#p;
    return { by: mix(1, nearer, k), to: this.#site.view.point(to[0], to[1], 0)[0] };
  }
  get says(): { name: string; text: string } | null {
    const { part, thing } = this.path;
    if (part === "size") return this.compare.guess.says;
    if (!part || !this.#has) return null;
    const { capital, proud, history } = this.#has.journey;
    if (part === "flag") return { name: capital.title, text: capital.text };
    const told = [...proud, ...history].find((t) => t.id === thing);
    return told ? { name: told.title, text: told.text } : (opens[part] ?? null);
  }
  open(id: string): boolean {
    return this.path.part === "size" ? this.compare.choose(id) : this.path.open(id);
  }
  /** One says now how many it is. */
  get asks(): Guess | null {
    const { guess } = this.compare;
    return this.path.part === "size" && guess.phase === "guess" ? guess : null;
  }
  /** One step back. False when one is at the country already. */
  back(): boolean {
    // Whoever leaves in the middle of a guess begins with another one.
    if (this.path.part === "size") this.compare.guess.leave();
    return this.path.back();
  }

  // ---- Where things are

  get #p() {
    return PLACES[this.#site.up ? "up" : "wide"];
  }
  /** What the way to a part is: the thing in the landscape that it grows from. Where it is, and where its name stands under it. */
  #door(part: Exclude<Part, "size">, journey: Journey): { spot: T.Vector3; low: number } {
    const { view } = this.#site;
    const { flag } = this.#p;
    const [x, y, w] = flag.small;
    if (part === "flag") return { spot: view.point(x + w / 2, y + w / 3, BEHIND)[0], low: w / 3 + 8 };
    if (part === "history") {
      const [x, y] = this.#hangs;
      return { spot: view.point(x, y + 14, BEFORE)[0], low: this.#site.up ? 34 : 26 };
    }
    const way = journey.proud
      .map((p) => this.#spot(p))
      .sort((a, b) => Math.abs(a[0] - this.#p.proud) - Math.abs(b[0] - this.#p.proud))[0] ?? [0, 0];
    return { spot: view.point(way[0], way[1], 12)[0], low: 20 };
  }
  /** Where the small quipu hangs: beside the globe, or in the middle when the globe is gone. */
  get #hangs(): [x: number, y: number] {
    const { small, inside } = this.#p.quipu;
    const k = this.aside;
    return [mix(small[0], inside[0], k), mix(small[1], inside[1], k)];
  }
  #spot(p: Journey["proud"][number]) {
    return p[this.#site.up ? "up" : "wide"];
  }
  /** What one can touch, or read, with its place. `spot` is the thing, and `at` is where the name begins under it. */
  signs(): (Sign & { spot: T.Vector3 })[] {
    const { view } = this.#site;
    const { part } = this.path;
    if (part === "size") return this.compare.signs();
    const { door } = this.compare;
    const size = this.path
      .ways()
      .filter((w) => w.id === "size")
      .map((w) => ({ ...w, name: names.size, ...door }));
    if (!this.#has) return size;
    const { journey, here: lives, home, city: at, quipu: cords } = this.#has;
    const { proud, history, capital, people } = journey;
    const down = (v: T.Vector3, by: number, behind: number) =>
      v.clone().addScaledVector(new T.Vector3(0, 1, 0), -by * view.point(0, 0, behind)[1]);
    // Names come when the things that they name are there.
    const k = this.#k;
    const here = { flag: k.people, proud: k.near, history: k.quipu };
    const ways = (!part || here[part] > 0.6 ? this.path.ways() : []).filter((w) => w.id !== "size");
    const all = ways.flatMap((w): (Sign & { spot: T.Vector3 })[] => {
      const thing = proud.find((p) => p.id === w.id);
      if (thing) {
        const [x, y, over] = this.#spot(thing);
        const spot = view.point(x, y, 12)[0];
        return [{ ...w, name: thing.name, spot, at: down(spot, over ? -18 : 20, 12), over }];
      }
      const i = history.findIndex((m) => m.id === w.id);
      const moment = history[i];
      if (moment) {
        const { quipu } = this.#p;
        const [x, y] = cords.begins(i);
        const px = (v: number) => view.point(quipu.x + x, quipu.top - y + v, BEHIND)[0];
        return [
          { ...w, name: moment.when, more: moment.name, spot: px(quipu.long / 2), at: px(quipu.long + 6) },
        ];
      }
      const { spot, low } = this.#door(w.id as Exclude<Part, "size">, journey);
      return [{ ...w, name: names[w.id as Part], spot, at: down(spot, low, BEHIND) }];
    });
    if (part === "flag" && this.#k.people > 0.6) {
      const under = (g: T.Group, n: number, name: string, more: string, id: string) => {
        const at = g.localToWorld(new T.Vector3((-(n - 1) * APART) / 2, -0.06, 0.3));
        all.push({ id, name, more, tells: true, next: false, now: false, at, spot: at });
      };
      const n = Math.round(people.millions);
      under(lives.group, peopleOf(people.millions).length, `${n} מיליון`, "אנשים גרים כאן", "people");
      under(home.group, 1, `${Math.round(HOME.millions)} מיליון`, "בישראל", "home");
      const on = at.getWorldPosition(new T.Vector3());
      const city = { id: "capital", name: capital.name, tells: true as const, next: false, now: true };
      all.push({ ...city, at: on, spot: on, beside: capital.side });
    }
    return [...all, ...size];
  }

  // ---- One picture after another

  /** `there`: the landscape stands, and nobody is on the way home. */
  step(dt: number, time: number, there = true, x?: number, z?: number) {
    const { calm, view } = this.#site;
    const { part } = this.path;
    const at = there ? part : null;
    const want = {
      aside: at ? 1 : 0,
      small: !there || (part && part !== "flag") ? 0 : 1,
      flag: at === "flag" ? 1 : 0,
      people: at === "flag" ? 1 : 0,
      gone: at && at !== "flag" ? 1 : 0,
      // The small one hangs on the wall as soon as it leads somewhere.
      hangs: there && (at === "history" || this.path.ways().some((w) => w.id === "history")) ? 1 : 0,
      quipu: at === "history" ? 1 : 0,
      near: at === "proud" ? 1 : 0,
    };
    for (const name of Object.keys(want) as (keyof typeof want)[]) {
      const d = want[name] - this.#k[name];
      this.#k[name] += calm ? d : Math.sign(d) * Math.min(Math.abs(d), dt / GOES);
    }
    this.compare.show(at === "size" ? "open" : there && !part ? "leads" : null);
    this.compare.step(dt, time, x, z);
    if (this.#has) this.#tell(this.#has, time);

    // The light is on what comes next, or on what is told about.
    const ways = there ? this.path.ways() : [];
    const lit = ways.find((v) => v.now) ?? ways.find((v) => v.next);
    const sign = lit && this.signs().find((v) => v.id === lit.id);
    const glow = this.#glow.mesh;
    // Paper is light already, so there it takes less.
    const much = lit?.id === "size" ? 0.45 : 1;
    this.#glow.on = sign ? much * (calm ? 0.8 : 0.72 + 0.28 * Math.sin(time * 2.6)) : 0;
    if (sign) {
      glow.position.copy(sign.spot).addScaledVector(BACK, 0.6);
      glow.rotation.y = SIDE;
      const wide = part === "history" && lit.id !== "history" ? 90 : 120;
      glow.scale.setScalar(view.point(0, 0, BEHIND)[1] * wide);
    }
  }
  #tell(has: Has, time: number) {
    const { calm, view, piece } = this.#site;
    const k = this.#k;
    const p = this.#p;

    // The flag: it goes up behind the wall, and grows when one comes to it.
    const [f, s] = [soft(k.flag), soft(k.small)];
    const [x, y, w] = [0, 1, 2].map((i) => mix(p.flag.small[i] ?? 0, p.flag.large[i] ?? 0, f)) as [
      number,
      number,
      number,
    ];
    const foot = this.#site.up ? 520 : 290;
    const [fp, fk] = view.point(x, y + (1 - s) * (foot - y + 20), BEHIND);
    const cloth = has.flag.group;
    cloth.visible = s > 0.001;
    cloth.position.copy(fp);
    cloth.scale.setScalar(fk * w);
    has.flag.long = (foot - y) / w;
    has.flag.step(calm ? 0.4 : time);

    const { here, home, near } = p.people;
    for (const [g, to] of [
      [has.here, here],
      [has.home, home],
    ] as const) {
      g.group.position.copy(this.#site.foot).setY(0).addScaledVector(RIGHT, to).addScaledVector(BACK, near);
      g.there = k.people;
    }

    // The quipu hangs on the wall, and then between its poles.
    const q = soft(k.quipu);
    const quipu = has.quipu.group;
    const [a, ak] = view.point(...this.#hangs, BEFORE);
    const [b, bk] = view.point(p.quipu.x, p.quipu.top, BEHIND);
    quipu.visible = k.hangs > 0.001;
    quipu.position.lerpVectors(a, b, q);
    quipu.scale.setScalar(mix(ak * mix(0.2, 0.28, this.aside), bk, q) * Math.max(0.001, soft(k.hangs)));
    has.quipu.hung = T.MathUtils.clamp(q * 2 - 1, 0, 1);
    has.quipu.step(calm ? 0 : time);

    has.city.visible = k.flag > 0.5;
    has.city.scale.setScalar(
      (0.095 / (piece.group.scale.x || 1)) * (calm ? 1 : 1 + 0.12 * Math.sin(time * 4)),
    );
  }
  dispose() {
    this.#has?.dispose();
    this.compare.dispose();
    this.#glow.dispose();
    this.#group.removeFromParent();
  }
}
