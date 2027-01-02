import * as T from "three";
import { BARREL, Corner, ON, SPOT, TO } from "./corner";
import type { Craft } from "./craft";
import { arc, Feat, put, type Troupe } from "./feat";
import { face, flesh, melon, peel, stripes } from "./fruits";
import { joined, type Paint, thing, toned } from "./inked";
import { blade } from "./metal";
import { between, type Lies, type Point, pops, turned } from "./steps";

// Whoever plays carries a melon to the barrel and cuts it in two with one blow, and the monkey would rather not look. Then
// each of them has a half in their hands, and both bite.

const WIDE = 0.37;
const MID = ON + WIDE / 2;
const REACH = 0.5;
const LIFT = 0.55;
const TURNS = 0.5;
const PUTS = 0.45;
const TAKES = 0.42;
const RAISES = 0.4;
const DOWN = 0.24;
const OPENS = 0.5;
const STICKS = 0.45;
const GIVES = 0.95;
const MOUTH = 0.5;
const EATS = 2.1;
/** How it is carried, as whoever carries it sees it. */
const HELD: Point = [0, 1.02, 0.4];
/** From the middle of the grip of the knife to where its blade begins. */
const GRIP = 0.12;
/** The knife stands in the board, with its grip up. */
const REST = { at: [0.12, 0.27, -0.24], to: [-0.16, -1, 0.08] } as const;
const RAISED: Point = [-0.1, 1.2, 0.2];
const LOW: Point = [-0.03, 0.845, 0.235];
/** One bite at the edge that is nearest to whoever eats it. */
const BITE = [
  [-0.15, 0.02, 0.45, 0.13],
  [0.01, 0, 0.42, 0.17],
  [0.17, 0.02, 0.45, 0.125],
] as const;
const RED = ["#ee4046", "#ff6a5c", "#f2545b"] as const;
const SEEDS = ["#2a1013", "#ee4046", "#2a1013"] as const;
const NAME = 0.26;
const UP = new T.Vector3(0, 1, 0);

interface Half {
  group: T.Group;
  inner: T.Group;
  bites: { value: T.Vector4[] };
}

export class Cleave extends Feat {
  readonly feat = "cleave";
  readonly spot = SPOT;
  readonly near = new T.Vector3(SPOT[0], 0.85, 3.1);
  protected readonly next = { take: "grabs", cut: "cuts", share: "shares" };
  readonly #corner: Corner;
  readonly #whole: T.Group;
  /** The one of whoever plays, and the one of the monkey. */
  readonly #halves: readonly [Half, Half];
  readonly #knife: T.Group;
  readonly #names: readonly T.Mesh[];
  #hit = false;

  constructor(craft: Craft, calm: boolean, troupe: Troupe, corner: Corner) {
    super(craft, calm, troupe);
    this.#corner = corner;
    const { b } = this;
    const rind = { shine: 0.7, map: stripes(craft), line: 0.0013 };
    const wet = { matte: true, map: flesh(craft), line: 0 };
    this.#whole = thing(craft, melon(), rind);
    const half = (): Half => {
      const bites = { value: BITE.map(() => new T.Vector4(0, 9, 0, 0)) };
      const part = (g: T.BufferGeometry, paint: Paint) => thing(craft, g, { ...paint, bites });
      const inner = thing(
        craft,
        joined(
          BITE.map(([x, y, z, r]) => toned(new T.SphereGeometry(r, 18, 14).translate(x, y, z), "#ff918c")),
        ),
        { within: true, line: 0, matte: true },
      );
      const group = new T.Group();
      group.add(part(peel("#ffffff"), rind), part(face(), wet), inner);
      return { group, inner, bites };
    };
    this.#halves = [half(), half()];
    this.#knife = thing(craft, blade(0.6, 0.125), { map: b.map, shine: 0.35, line: 0.0012 });
    this.#names = [0, 1].map(() => {
      const m = craft.words("1/2", 0.001);
      m.renderOrder = 10;
      return m;
    });
    b.group.add(this.#whole, ...this.#halves.map((h) => h.group), this.#knife, ...this.#names);
    this.pose(0);
  }
  get does() {
    const { now } = this.b;
    if (["take", "grabs", "turns", "puts"].includes(now)) return "take" as const;
    if (["arms", "cut", "cuts", "sticks"].includes(now)) return "split" as const;
    return now === "share" || now === "shares" ? ("give" as const) : null;
  }
  /** A finger needn't be as careful as the knife. */
  override get under() {
    return this.b.now === "cut" ? { at: new T.Vector3(BARREL[0], MID, BARREL[1]), wide: WIDE * 1.6 } : null;
  }
  shot(upright: boolean) {
    return this.#corner.shot(upright, ["cut", "cuts"].includes(this.b.now) ? 0.5 : 0);
  }
  protected goes() {
    const { b } = this;
    const ends = (long: number, next: string) => b.over(long) && b.go(next);
    if (b.now === "grabs") ends(REACH + LIFT, "turns");
    else if (b.now === "turns") ends(TURNS, "puts");
    else if (b.now === "puts") ends(PUTS + 0.1, "arms");
    else if (b.now === "arms") ends(TAKES + RAISES, "cut");
    else if (b.now === "cut") this.#hit = false;
    else if (b.now === "cuts") {
      if (!this.#hit && b.over(DOWN)) {
        this.#hit = true;
        b.flash([BARREL[0], MID + 0.06, BARREL[1] + 0.2], 0.35);
        b.spurt([BARREL[0], MID + 0.08, BARREL[1]], 18, 1.4, 0.02, RED);
      }
      ends(DOWN + OPENS, "sticks");
    } else if (b.now === "sticks") ends(STICKS, "share");
    else if (b.now === "shares") {
      if (b.t < 0.1) this.#hit = false;
      if (!this.#hit && b.over(GIVES + MOUTH)) {
        this.#hit = this.got = true;
        for (const h of this.#halves) {
          const at = h.group.localToWorld(new T.Vector3(0, 0.05, 0.42));
          this.craft.group.worldToLocal(at);
          b.spurt([at.x, at.y, at.z], 11, 1, 0.017, SEEDS);
        }
      }
      ends(GIVES + MOUTH + EATS, "gone");
    }
  }
  /** Where a half lies on the board: the one of whoever plays is nearer to the street. */
  #open(i: number, k: number): Lies {
    const e = i ? 1 : -1;
    const shut = { at: new T.Vector3(BARREL[0], MID, BARREL[1]), turn: this.#side(i) };
    const open = {
      at: new T.Vector3(BARREL[0] - 0.08 + e * 0.195, MID - 0.01, BARREL[1] + 0.02 - e * 0.03),
      turn: turned(0.62, e * -0.12, e * 0.12),
    };
    const m = between(shut, open, k, 0.03);
    const l = { at: new T.Vector3(), turn: new T.Quaternion() };
    m.decompose(l.at, l.turn, new T.Vector3());
    return l;
  }
  /** Its cut side is where the blade goes through. */
  #side(i: number) {
    return new T.Quaternion()
      .setFromAxisAngle(UP, TO + Math.PI / 2)
      .multiply(turned(i ? Math.PI / 2 : -Math.PI / 2));
  }
  protected pose(_dt: number) {
    const { b, load } = this;
    const { now } = b;
    const { Left, Right } = load.hands;
    if (["turns", "puts", "arms", "cut", "cuts", "sticks", "share", "shares"].includes(now)) this.faces = TO;
    const whole = ["grabs", "turns", "puts", "arms", "cut"].includes(now) || (now === "cuts" && b.t < DOWN);
    const board = new T.Vector3(BARREL[0], MID, BARREL[1]);
    this.#whole.visible = whole;
    // It isn't there when something else happens here.
    this.#knife.visible = now !== "";
    const both = (at: T.Vector3, much: number, wide: number) => {
      for (const [g, e] of [
        [Left, 1],
        [Right, -1],
      ] as const) {
        g.at.copy(this.world(at));
        g.much = much;
        g.rod = null;
        g.round = wide / 2;
        g.palm = [-e, 0.12, -0.15];
        g.along = [0, -0.1, 1];
      }
    };
    load.glad = 0;
    if (now === "take") this.looks(this.from);
    else if (now === "grabs") {
      const k = this.part(0, REACH);
      const up = this.part(REACH, LIFT);
      const at = arc(this.from, this.mine(HELD), up, 0.12);
      const wide = this.wide + (WIDE - this.wide) * up;
      this.#whole.position.copy(at);
      this.#whole.scale.setScalar(wide);
      load.lean = k * (1 - up);
      load.low = 0.7 * load.lean;
      both(at, k, wide);
      this.looks(at);
    } else if (now === "turns") {
      const at = this.mine(HELD);
      this.#whole.position.copy(at);
      both(at, 1, WIDE);
      this.looks(board);
    } else if (now === "puts") {
      const k = this.part(0, PUTS);
      const at = arc(this.mine(HELD), board, k, 0.1);
      this.#whole.position.copy(at);
      both(at, 1 - this.part(PUTS * 0.7, 0.24), WIDE);
      load.lean = 0.25 * k;
      this.looks(board);
    } else if (whole) this.#whole.position.copy(board);
    this.#cuts(now);
    const open = (now === "cuts" && !whole) || ["sticks", "share", "shares"].includes(now);
    for (const { group } of this.#halves) group.visible = open;
    if (open) this.#parts(now);
    this.#watches(now);
    this.#write(now, open);
    this.#shade(now, whole, open);
  }
  /** The knife, and the hand that has it. */
  #cuts(now: string) {
    const { b, load } = this;
    const { Right, Left } = load.hands;
    const rest = new T.Vector3(BARREL[0] + REST.at[0], ON + REST.at[1], BARREL[1] + REST.at[2]);
    const sticks = new T.Vector3(...REST.to).normalize();
    const ahead = new T.Vector3(Math.sin(TO), 0, Math.cos(TO));
    const raised = {
      at: this.mine(RAISED),
      to: ahead.clone().addScaledVector(UP, 0.28).normalize(),
    };
    const low = { at: this.mine(LOW), to: ahead.clone().addScaledVector(UP, -0.05).normalize() };
    let [at, to] = [rest, sticks];
    const go = (
      a: { at: T.Vector3; to: T.Vector3 },
      c: { at: T.Vector3; to: T.Vector3 },
      k: number,
      high = 0,
    ) => {
      at = arc(a.at, c.at, k, high);
      to = a.to.clone().lerp(c.to, k).normalize();
    };
    const lies0 = { at: rest, to: sticks };
    let much = 0;
    if (now === "arms") {
      much = this.part(0, TAKES);
      go(lies0, raised, this.part(TAKES, RAISES), 0.12);
      load.lean = 0.25 * (1 - this.part(TAKES, RAISES)) - 0.1 * this.part(TAKES, RAISES);
      this.looks(this.b.t < TAKES ? rest : new T.Vector3(BARREL[0], MID, BARREL[1]));
    } else if (now === "cut") {
      much = 1;
      const sways = b.calm ? 0 : Math.sin(b.t * 2.2) * 0.02;
      raised.at.y += sways;
      go(raised, low, 0);
      this.looks(new T.Vector3(BARREL[0], MID, BARREL[1]));
    } else if (now === "cuts") {
      much = 1;
      const k = b.calm ? 1 : Math.min(1, b.t / DOWN) ** 2;
      go(raised, low, k);
      // The blade goes round in front of it, and not straight down.
      at.addScaledVector(ahead, 0.05 * Math.sin(Math.PI * k));
      load.lean = 0.5 * k;
      load.low = 0.5 * k;
    } else if (now === "sticks") {
      const k = this.part(0, STICKS * 0.7);
      much = 1 - this.part(STICKS * 0.7, STICKS * 0.3);
      go(low, lies0, k, 0.25);
      load.lean = 0.5 - 0.3 * k;
      load.low = 0.5 * (1 - k);
    }
    const x = to.clone().negate();
    // Its flat sides look to both sides of whoever holds it, and its sharp one ahead and then down.
    const z = new T.Vector3(Math.cos(TO), 0, -Math.sin(TO));
    z.addScaledVector(x, -z.dot(x)).normalize();
    const y = new T.Vector3().crossVectors(z, x);
    this.#knife.quaternion.setFromRotationMatrix(new T.Matrix4().makeBasis(x, y, z));
    this.#knife.position.copy(at).addScaledVector(to, GRIP);
    if (!["arms", "cut", "cuts", "sticks"].includes(now)) return;
    Left.much = 0;
    Right.at.copy(this.world(at));
    Right.much = much;
    Right.round = 0.045;
    Right.rod = this.way(to);
    Right.palm = [1, -0.25, 0.1];
  }
  /** Both halves, on the board and then in the hands of each. */
  #parts(now: string) {
    const { b, load } = this;
    const { Left, Right } = load.hands;
    const k = now === "cuts" ? (b.calm ? 1 : pops(Math.min(1, (b.t - DOWN) / (OPENS * 0.8)))) : 1;
    const eats = now === "shares";
    const gives = eats ? this.part(0.3, GIVES - 0.3) : 0;
    const to = eats ? this.part(GIVES, MOUTH * 0.8) : 0;
    const bites = eats && this.#hit;
    const chews = bites && !b.calm ? Math.max(0, Math.sin((b.t - GIVES - MOUTH) * 7)) * 0.02 : 0;
    const down = eats ? this.part(GIVES + MOUTH + 0.25, 0.4) : 0;
    const c = this.#corner;
    this.#halves.forEach(({ group, inner, bites: gone }, i) => {
      const lie = this.#open(i, k);
      inner.visible = bites;
      BITE.forEach(([x, y, z, r], j) => void gone.value[j]?.set(x, bites ? y : 9, z, r));
      if (!eats) {
        put(group, lie, WIDE);
        return;
      }
      // Held before the chest, and then up to the mouth, with the edge to it.
      const chest = i ? c.out(0, 0.4, 0.4) : this.mine([-0.06, 1.12, 0.38]);
      const mouth = i ? c.out(0, 0.53, 0.43) : this.lips(0.135, -0.055);
      const turn = (i ? c.turn : this.yaw) + Math.PI;
      const at = arc(lie.at, chest, gives, 0.16).lerp(mouth, to * (1 - down * 0.75));
      at.y -= chews;
      const held = Corner.shows(0.8 - 0.2 * to).multiply(turned(0.1 + 0.2 * to * (1 - down), turn));
      put(group, { at, turn: lie.turn.clone().slerp(held, gives) }, WIDE);
    });
    if (!eats) return;
    const [mine, its] = this.#halves.map((h) => h.group.position) as [T.Vector3, T.Vector3];
    const under = { palm: [0.25, 1, 0] as Point, along: [0.15, -0.1, 1] as Point };
    Object.assign(Right, under, { rod: null, round: WIDE / 2, much: this.part(0, 0.3) });
    Right.at.copy(this.world(mine));
    // The left hand gives the other one to the monkey, and comes back to hold its own.
    Object.assign(Left, { rod: null, round: WIDE / 2, palm: [-0.3, 1, -0.1], along: [-0.1, 0, 1] });
    const back = this.part(GIVES + 0.05, 0.35);
    Left.much = b.t < GIVES ? this.part(0, 0.3) : Math.max(1 - this.part(GIVES, 0.16), back);
    Left.at.copy(this.world(back > 0 ? mine : its));
    if (back > 0) Left.palm = [-0.85, 0.5, -0.1];
    load.lean = 0.2 * (1 - this.part(0.3, 0.4)) + 0.12 * Math.sin(Math.PI * gives);
    load.twist = 10 * Math.sin(Math.PI * gives);
    load.glad = down;
    this.bite(GIVES + MOUTH * 0.3, GIVES + MOUTH, GIVES + MOUTH + 1.2);
    this.looks(gives < 1 ? its : down > 0.5 ? c.out(0, 0.66, 0.2) : mine);
  }
  #watches(now: string) {
    const { b } = this;
    const c = this.#corner;
    const m = c.monkey;
    m.do("sits");
    const v = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
    const hides = now === "cut" || (now === "arms" && b.t > TAKES) || (now === "cuts" && b.t < DOWN + 0.25);
    if (hides) {
      // Both hands before its eyes. Now and then it looks through them.
      const peeps = now === "cut" && Math.sin(b.t * 1.7) > 0.75 ? 0.055 : 0;
      m.plays = {
        left: v(-0.065 - peeps, 0.665, 0.235),
        right: v(0.065, 0.665, 0.235),
        nod: 0.16,
        side: 0,
        tilt: 0.05,
        palms: { left: [0.1, 0, -1], right: [-0.1, 0, -1] },
        grips: { left: 0.2, right: 0.2 },
      };
    } else if (now === "cuts" || now === "sticks" || now === "share")
      m.plays = {
        left: v(-0.27, 0.58, 0.36),
        right: v(0.27, 0.58 + (b.calm ? 0 : 0.03 * Math.sin(b.t * 9)), 0.36),
        nod: 0.12,
        side: -0.35,
        tilt: 0.1,
        face: "happy",
      };
    else if (now === "shares") {
      const its = c.in(this.#halves[1].group.position);
      const near = this.part(0.35, 0.4);
      const wide = 0.165;
      m.plays = {
        left: v(-0.25, 0.5, 0.4).lerp(v(its.x - wide, its.y - 0.04, its.z + 0.02), near),
        right: v(0.25, 0.5, 0.4).lerp(v(its.x + wide, its.y - 0.04, its.z + 0.02), near),
        nod: 0.22,
        side: 0,
        tilt: this.#hit && !b.calm ? 0.06 * Math.sin(b.t * 5) : 0,
        face: this.#hit ? "happy" : "open",
        // Under it, one from each side.
        palms: { left: [0.9, 0.45, -0.1], right: [-0.9, 0.45, -0.1] },
        grips: { left: 0.4, right: 0.4 },
      };
    } else m.plays = null;
  }
  #write(now: string, open: boolean) {
    const { b } = this;
    const k = !open
      ? 0
      : now === "cuts"
        ? pops(b.part(DOWN + 0.15, 0.3))
        : now === "shares"
          ? 1 - b.part(GIVES, 0.25)
          : 1;
    this.#names.forEach((m, i) => {
      const { x, y, z } = this.#halves[i as 0 | 1].group.position;
      m.visible = k > 0.01;
      m.position.set(x, y + 0.27, z + 0.06);
      m.scale.setScalar(NAME * Math.max(0.001, k));
    });
  }
  #shade(now: string, whole: boolean, open: boolean) {
    const [x, z] = BARREL;
    const lying = whole && ["arms", "cut", "cuts"].includes(now);
    this.b.shades([
      ...(lying ? [[x, z, WIDE * 0.9, ON] as const] : []),
      ...(open && now !== "shares"
        ? this.#halves.map(({ group: { position: p } }) => [p.x, p.z, WIDE * 0.9, ON] as const)
        : []),
    ]);
  }
}
