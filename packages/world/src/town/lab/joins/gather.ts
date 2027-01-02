import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import { type Aim, Point } from "../../../characters/point";
import type { Doer, Doing } from "../../../characters/strike";
import type { Made, Task, Three } from "../data";
import { asGlass, type Form } from "../glass";
import type { Tile } from "../table";
import { carried } from "./carried";
import {
  type Atom,
  atoms,
  formOf,
  type Goal,
  handsOf,
  type Ladder,
  readLike,
  readSteps,
  reads,
  type Tried,
  tryOut,
} from "./goals";
import { evening, Pointing } from "./pointing";
import { type Drawn, ease, mix, type Now, type Sounds, type Stage, Stone, V, type View, WALL } from "./stage";
import type { Waters } from "./waters";

/** The stone on which the atoms take hold of each other. */
const STONE = [-0.93, -26.3099] as const;
/** A step this long to the side is the next column of the wall, and one forward the next row up. */
const STEP = 0.5;
/** Where she stands for the middle of the wall, and for its highest row. */
const MIDDLE = 0.4;
const FIRST = -23.2;
/** From here on one is on the way to the stone, and doesn't point any more. */
const NEAR = -25.3;
/** The most that one carries. */
const MOST = 5;
/** How one reads the formula. What it needs is never shown on the wall. */
const HINTS = 2;
/** Seconds: an element on its way to her, the atoms to each other, and how long it is told what didn't fit. */
const COMES = 1.05;
const MEETS = 1.2;
const SAYS = 5;
/** Since the molecule is there: when others come of it, when they come over the roof, and when it is over. */
const MANY = 1.7;
const FALLS = 3;
const STAYS = 16;
/** What one keeps has no water to look at, so one can go on sooner. */
const KEEPS = 2.5;
/** So many more, which is as many balls as the glass draws in one go. */
const SWARM = 30;
const GLASSY: Three = [0.85, 0.95, 1];

interface Taken {
  tile: Tile;
  from: T.Vector3;
  at: T.Vector3;
  t: number;
  /** There is no free hand for it: it goes back to its tile. */
  back: boolean;
}

/**
 * Before the wall of the elements, without a hint: the game says only what to build. Whoever plays points at the wall and
 * takes what they think it needs, every step moves the light, and on the stone the atoms try to hold each other.
 */
export class Gather implements Stage {
  readonly ground = new T.Group();
  readonly over = new T.Group();
  readonly quiet = "wall";
  readonly #stone = new Stone([0.55, 0.9, 1], ...STONE);
  readonly #pointing: Pointing;
  readonly #tiles: readonly Tile[];
  readonly #ladder: Ladder;
  readonly #sound: (name: Sounds) => void;
  readonly #over?: (make: ((o: Doer) => Doing) | null) => void;
  readonly #waters: Waters;
  readonly #aim: Aim = { at: V(0, 9, -34), much: 0, tip: V(0, -99, 0) };
  #points = false;
  #goal: Goal;
  #taken: Taken[] = [];
  #phase: "take" | "meet" | "told" | "made" = "take";
  /** Seconds since this phase began, and since somebody came. */
  #t = 0;
  #clock = 0;
  #tile: Tile | undefined;
  #pop = 0;
  #took = 9;
  #hints = 0;
  /** Another molecule that one reads step by step. What was taken waits. */
  readonly #example = new Example<{ name: string; text: string }>();
  #looked = 0;
  #missed = false;
  #tried: Tried | null = null;
  #onStone = false;
  /** Somebody was here and knows what is asked. */
  #asked = false;
  /** Where the eye stands. It follows softly. */
  readonly #eye = { x: 0, z: -19, yaw: 0, pitch: 12, back: 7.6 };
  #dark = 0;
  #seen = 0;
  #made: Made[] = [];

  constructor(
    o: {
      tiles: readonly Tile[];
      onSound(name: Sounds): void;
      over?(make: ((o: Doer) => Doing) | null): void;
    },
    ladder: Ladder,
    waters: Waters,
  ) {
    this.#tiles = o.tiles;
    this.#sound = o.onSound;
    this.#over = o.over;
    this.#waters = waters;
    this.#ladder = ladder;
    this.#goal = ladder.goal;
    this.#pointing = new Pointing();
    this.ground.add(this.#stone.mesh);
    this.over.add(this.#pointing.group);
  }
  get dark() {
    return this.#dark;
  }
  /** Only what was taken stays lit on the wall. Everything else would be a hint. */
  get lit() {
    return [...new Set(this.#taken.map((b) => b.tile.symbol))];
  }
  get pointsAt() {
    return this.#tile?.symbol;
  }
  readonly goal = WALL;
  get open() {
    return this.#mine;
  }
  get #mine() {
    return this.#ladder.now.from === "wall";
  }
  holds(x: number, z: number, was: boolean) {
    return this.#mine && Math.abs(x) < (was ? 7.5 : 7) && z < (was ? -16.5 : -18.2) && z > -30;
  }
  view(up: boolean): View {
    const { x, z, yaw, pitch, back } = this.#eye;
    const high = up ? 2.5 : 1.3;
    const side = up ? 0.12 : 1.5;
    const far = 12;
    const foot: [number, number] = [x + Math.cos(yaw) * side, z - Math.sin(yaw) * side];
    return {
      foot,
      yaw: (yaw * 180) / Math.PI,
      back,
      high,
      to: [
        foot[0] - Math.sin(yaw) * far,
        high + Math.tan((pitch * Math.PI) / 180) * (back + far),
        foot[1] - Math.cos(yaw) * far,
      ],
      fov: up ? 76 : 60,
    };
  }
  begin() {
    this.#example.close();
    if (this.#phase === "made") this.#next();
    else if (this.#phase !== "take") this.#again();
    if (!this.#mine) return;
    this.#asked = true;
    if (this.#goal !== this.#ladder.goal) this.#fresh();
    // What the molecule turns into comes while one looks for its atoms. Without it there is only the molecule.
    if (this.#becomes) void this.#waters.bring();
  }
  /** What comes of it. Whoever keeps it for the next step has only the molecule. */
  get #becomes() {
    return this.#ladder.now.keeps ? undefined : this.#goal.becomes;
  }
  #fresh() {
    this.#goal = this.#ladder.goal;
    this.#taken = [];
    this.#hints = 0;
    this.#missed = false;
    this.#tried = null;
    this.#phase = "take";
    this.#t = 0;
  }
  #next() {
    this.#ladder.next();
    this.#fresh();
  }
  /** Back to the wall, with everything that fits. */
  #again() {
    this.#taken = this.#taken.filter((b) => !b.back);
    for (const b of this.#taken) {
      b.from.copy(b.at);
      b.t = 0;
    }
    this.#phase = "take";
    this.#t = 0;
  }
  says(): Task {
    const goal = this.#goal;
    const { now, page } = this.#example;
    if (now && page) return { ...now, act: "next", ready: true, example: page };
    const asks = {
      id: `wall-${goal.id}`,
      missed: this.#missed,
      hints: this.#hints,
      more: this.#hints < HINTS,
      example: this.#phase === "take",
    };
    if (this.#phase === "made") {
      const then = this.#t > FALLS + 1.2 && this.#waters.here ? this.#becomes : undefined;
      const text = then?.text ?? this.#ladder.now.keeps ?? goal.text;
      return { name: then?.name ?? goal.name, text, act: "bond", ready: false };
    }
    if (this.#phase === "told") return { ...this.#tells(), act: "bond", ready: false, asks };
    const some = this.#taken.length;
    if (this.#onStone)
      return {
        name: goal.ask,
        text: some ? "לוחצים, והאטומים מתחברים." : "קודם לוקחים יסודות מהטבלה.",
        act: "bond",
        ready: some > 0 && this.#phase === "take",
        asks,
      };
    const text =
      some >= MOST
        ? "הידיים מלאות. מחברים על האבן שמאירה."
        : (reads(goal)[this.#hints - 1] ??
          (some ? "לוקחים עוד, או מחברים על האבן שמאירה." : "כל צעד מזיז את הקרן. לוחצים, ולוקחים יסוד."));
    const ready = some < MOST && this.#phase === "take";
    return { name: goal.ask, text, act: "take", of: this.#tile?.name, ready, asks };
  }
  /** Why it isn't what was asked for yet, and what one does about it. */
  #tells(): { name: string; text: string } {
    const { extra, middle, free } = this.#tried ?? NOTHING;
    const what = this.#taken[extra[0] ?? -1];
    if (what)
      return {
        name: `אין יד פנויה ל${what.tile.name}`,
        text: extra.length > 1 ? "מה שלא מתאים חוזר לטבלה." : "האטום הזה חוזר לטבלה.",
      };
    const hub = atoms[this.#goal.middle];
    const name = this.#goal.ask.replace("להרכיב", "עוד לא");
    if (middle < 0) return { name, text: `חסר אטום עם ${handsOf(hub.hands)}. הוא מחכה בטבלה.` };
    return {
      name,
      text: `ל${hub.name} ${free === 1 ? "נשארה יד פנויה" : `נשארו ${handsOf(free)} פנויות`}. לוקחים עוד אטום מהטבלה.`,
    };
  }
  act() {
    if (this.#example.on) return this.example("on");
    if (this.#phase !== "take") return;
    if (this.#onStone) {
      if (!this.#taken.length) return;
      for (const b of this.#taken) b.from.copy(b.at);
      this.#tried = tryOut(
        this.#goal,
        this.#taken.map((b) => b.tile.symbol),
      );
      this.#phase = "meet";
      this.#t = 0;
      return this.#sound("throw");
    }
    const tile = this.#tile;
    if (!tile || this.#aim.much < 0.5 || this.#taken.length >= MOST) return;
    if (!(tile.symbol in atoms)) asGlass(tile.symbol, evening(tile.colour));
    const from = this.#aim.at.clone();
    this.#taken.push({ tile, from, at: from.clone(), t: 0, back: false });
    this.#took = 0;
    this.#sound("throw");
  }
  /** Whoever climbs the wall takes an element there, once a molecule was asked for. It comes to them on the floor. */
  takes(symbol: string): boolean {
    const tile = this.#tiles.find((t) => t.symbol === symbol);
    if (!tile || !this.#asked || !this.#mine || this.#phase !== "take" || this.#taken.length >= MOST)
      return false;
    if (!(symbol in atoms)) asGlass(symbol, evening(tile.colour));
    this.#taken.push({ tile, from: tile.at.clone(), at: tile.at.clone(), t: 0, back: false });
    return true;
  }
  hint() {
    if (this.#phase === "made" || this.#example.on || this.#hints >= HINTS) return;
    this.#hints++;
    this.#sound("tap");
  }
  example(way: Showing) {
    if (way === "open" && this.#phase !== "take") return;
    show(this.#example, way, () => readSteps(readLike(this.#goal, this.#looked++)));
    this.#sound("tap");
  }
  made() {
    return this.#made;
  }

  step(now: Now, out: Drawn) {
    const { dt, her, up, calm, on, here, near } = now;
    this.#clock += dt;
    this.#t += dt;
    this.#made = [];
    this.#onStone = here && this.#stone.has(her);
    const taking = here && this.#phase === "take" && !this.#onStone && her.z > NEAR;
    this.#point(taking, now);
    this.#follow(now);
    this.#seen += ((this.#mine ? 1 : 0) - this.#seen) * (1 - Math.exp(-dt * 3));
    const calls = near || (taking && this.#taken.length > 0);
    const beat = calm ? 0.6 : 0.6 + 0.4 * Math.sin(this.#clock * 3.2);
    this.#stone.set(
      this.#onStone && this.#phase !== "made" ? 1 : calls ? beat : 0,
      calls && !calm ? (this.#clock * 0.55) % 1 : -1,
      this.#seen * (this.#phase === "made" ? 0.3 : mix(0.3, 1, on)),
    );
    const dark = this.#phase === "take" ? 0 : this.#phase === "made" && this.#t > FALLS + 1 ? 0.45 : 0.8;
    this.#dark += (dark - this.#dark) * (1 - Math.exp(-dt * 3.5));
    if (on <= 0) return;

    // Everything hangs on the line from her to the wall.
    const { yaw } = this.#eye;
    const right = V(Math.cos(yaw), 0, -Math.sin(yaw));
    const mid = V(mix(STONE[0], -3.7, 0.34), up ? 4.7 : 3.9, mix(STONE[1], -34.6, 0.34));
    const size = (up ? 1.35 : 1) * this.#goal.size;
    // What was built before goes along, above the atoms of now.
    if (this.#phase === "take")
      (this.#ladder.now.has ?? []).forEach((shape, i) => {
        const at = V(her.x, (up ? 3.5 : 3.1) + i * 0.5, her.z).addScaledVector(right, up ? -0.75 : -1);
        carried(out, shape, at, yaw, on, 0);
      });
    if (this.#phase === "take") this.#carry(now, right, out);
    else if (this.#phase === "meet") this.#meet(now, mid, size, out);
    else if (this.#phase === "told") this.#told(now, mid, size, out);
    else this.#many(now, mid, size, right, out);
  }
  /** The light goes to the tile that belongs to where she stands. */
  #point(taking: boolean, { dt, her, up, calm, on, here }: Now) {
    const aim = this.#aim;
    if (taking) {
      const column = 9.5 + (her.x - MIDDLE) / STEP;
      const row = Math.max(1, 1 + (her.z - FIRST) / STEP);
      // The two long rows at the bottom stand half a tile to the side. What is pointed at holds on a little.
      const far = (c: Tile) =>
        Math.hypot(c.column - (c.row > 7 ? 0.5 : 0) - column, (c.row - row) * 0.9) -
        (c === this.#tile ? 0.3 : 0);
      let best = this.#tile ?? this.#tiles[0];
      for (const c of this.#tiles) if (best && far(c) < far(best)) best = c;
      if (best !== this.#tile) {
        this.#tile = best;
        this.#pop = 0;
      }
    }
    const tile = this.#tile;
    this.#pop += dt;
    this.#took += dt;
    if (here !== this.#points) {
      this.#points = here;
      this.#over?.(here ? (o) => new Point(o, aim) : null);
    }
    aim.much = calm ? (taking ? 1 : 0) : aim.much + ((taking ? 1 : 0) - aim.much) * (1 - Math.exp(-dt * 7));
    if (aim.much < 0.01) aim.much = 0;
    if (!tile) return;
    aim.at.lerp(tile.at, calm ? 1 : 1 - Math.exp(-dt * 12));
    const k = aim.much * on;
    const pop = calm ? 1 : ease(0, 0.22, this.#pop);
    const { foot, yaw, back, high } = this.view(up);
    const a = (yaw * Math.PI) / 180;
    // It comes a little out of the wall. On its side the picture is low, and so the high ones come down below the words.
    const at = tile.at
      .clone()
      .lerp(V(foot[0] + Math.sin(a) * back, high, foot[1] + Math.cos(a) * back), 0.1 * pop);
    at.y -= (up ? 0.15 : 0.2) + (up ? 0 : 2.3 * ease(10, 15, tile.at.y));
    const from = aim.tip.y > -9 ? aim.tip : V(her.x, 1.5, her.z);
    const took = Math.max(0, 1 - this.#took / 0.9);
    this.#pointing.show(tile, {
      from,
      to: aim.at,
      at,
      size: up ? 2.6 : 3.3,
      k,
      pop,
      took,
      time: calm ? 0 : this.#clock,
    });
  }
  /** The eye stands behind her, on the line to what she looks at. */
  #follow({ dt, her, up, on }: Now) {
    const e = this.#eye;
    const takes = this.#phase === "take" && !this.#onStone;
    const falls = this.#phase === "made" && this.#t > MANY;
    const to = takes ? this.#aim.at : LOOKS;
    const yaw = Math.atan2(her.x - to.x, her.z - to.z) * (up ? 1 : 0.86);
    const back = up ? 7.6 : takes ? 4.5 : 5.6;
    const high = up ? 2.5 : 1.3;
    const rise =
      (Math.atan2(to.y - high, Math.hypot(to.x - her.x, to.z - her.z) + (up ? 7.6 : 4.5)) * 180) / Math.PI;
    const pitch = falls
      ? up
        ? 15
        : 17
      : takes
        ? Math.min(up ? 17.6 : 22.5, Math.max(8, rise - (up ? 18 : 12)))
        : up
          ? 11
          : 10;
    if (on < 0.02) Object.assign(e, { x: her.x, z: her.z, yaw, pitch, back });
    const k = 1 - Math.exp(-dt * 3.4);
    e.x += (her.x - e.x) * Math.min(1, k * 1.6);
    e.z += (her.z + (falls ? (up ? 1.6 : 3) : this.#onStone ? 0.6 : 0) - e.z) * k;
    e.yaw += (yaw - e.yaw) * k;
    e.pitch += (pitch - e.pitch) * k * 0.7;
    e.back += (back - e.back) * k;
  }
  /** What was taken hangs over her, each with its letter. */
  #carry({ dt, her, up, calm, on }: Now, right: T.Vector3, { list, dots, tags }: Drawn) {
    const n = this.#taken.length;
    this.#taken.forEach((b, i) => {
      b.t += dt;
      const { symbol } = b.tile;
      const bob = calm ? 0 : 0.05 * Math.sin(this.#clock * 1.8 + i * 2);
      const rest = V(her.x, (up ? 2.5 : 2.28) + bob, her.z).addScaledVector(
        right,
        (i - (n - 1) / 2) * (up ? 0.66 : 0.7),
      );
      const k = calm ? 1 : ease(0, COMES, b.t);
      if (k < 1) b.at.copy(arc(b.from, rest, k));
      else b.at.lerp(rest, calm ? 1 : 1 - Math.exp(-dt * 10));
      list.push({
        shape: single(symbol),
        at: b.at.clone(),
        turn: flat,
        size: mix(1.5, up ? 0.72 : 0.74, k),
        show: on,
        blur: 0,
        deep: 0,
        light: 1.15,
      });
      if (k > 0.5) tags.push({ name: symbol, at: b.at.clone(), far: 0, show: on, over: 0 });
      if (calm || b.t > COMES + 0.3) return;
      const colour = atoms[symbol as Atom]?.colour ?? GLASSY;
      for (let j = 1; j < 12; j++) {
        const q = ease(0, COMES, b.t - j * 0.035);
        if (q > 0)
          dots.push({
            at: arc(b.from, rest, q),
            size: 0.15 * (1 - j / 13),
            colour,
            show: 0.5 * on * (1 - q),
          });
      }
    });
  }
  /** The place of each of them in the molecule. Those with no place wait beside it. */
  #place(i: number, mid: T.Vector3, size: number): T.Vector3 {
    const { middle, parts, extra } = this.#tried ?? NOTHING;
    if (i === middle) return mid.clone();
    const part = this.#goal.parts[parts.indexOf(i)];
    // With nobody in the middle the others stay apart from each other.
    if (part)
      return V(...part.at)
        .multiplyScalar(size * (middle < 0 ? 1.25 : 1))
        .applyAxisAngle(UPWARDS, this.#eye.yaw)
        .add(mid);
    return V((extra.indexOf(i) - (extra.length - 1) / 2) * 0.9, 1.35, 0)
      .multiplyScalar(size)
      .applyAxisAngle(UPWARDS, this.#eye.yaw)
      .add(mid);
  }
  #meet({ calm, on }: Now, mid: T.Vector3, size: number, { list }: Drawn) {
    const k = calm ? 1 : ease(0.05, MEETS, this.#t);
    this.#taken.forEach((b, i) => {
      b.at.copy(arc(b.from, this.#place(i, mid, size), k));
      const shape = single(b.tile.symbol);
      const big = mix(0.72, size, k);
      list.push({ shape, at: b.at.clone(), turn: flat, size: big, show: on, blur: 0, deep: 0, light: 1.15 });
    });
    if (k < 1) return;
    const { whole, extra } = this.#tried ?? NOTHING;
    this.#t = 0;
    for (const i of extra) {
      const b = this.#taken[i];
      if (!b) continue;
      b.back = true;
      b.from.copy(b.at);
    }
    this.#phase = whole && !extra.length ? "made" : "told";
    if (this.#phase === "told") this.#missed = true;
    this.#sound(this.#phase === "made" ? "right" : "tap");
  }
  /** What fits holds on, its free hands are seen, and what doesn't fit goes back to the wall. */
  #told({ calm, on }: Now, mid: T.Vector3, size: number, { list }: Drawn) {
    const { middle, parts, whole } = this.#tried ?? NOTHING;
    const turn = new T.Quaternion().setFromAxisAngle(UPWARDS, this.#eye.yaw);
    const base = { turn, size, show: on, blur: 0, deep: 0, light: 1 };
    if (middle >= 0)
      list.push({
        ...base,
        shape: formOf(
          this.#goal,
          parts.map((i) => i >= 0),
        ),
        at: mid,
      });
    this.#taken.forEach((b, i) => {
      if (!b.back) {
        b.at.copy(this.#place(i, mid, size));
        if (middle < 0) list.push({ ...base, shape: single(b.tile.symbol), at: b.at.clone() });
        return;
      }
      const k = calm ? 1 : ease(1.2, 2.6, this.#t);
      const at = arc(b.from, b.tile.at, k);
      if (k < 1) list.push({ ...base, shape: single(b.tile.symbol), at, show: on * (1 - ease(0.85, 1, k)) });
    });
    if (whole && this.#t > 3) {
      // Without what didn't fit it is the right one.
      this.#taken = this.#taken.filter((b) => !b.back);
      this.#phase = "made";
      this.#t = 0;
      return this.#sound("right");
    }
    if (this.#t > SAYS) this.#again();
  }
  /** It is the right one. Many more come of it, and together they are the thing itself. */
  #many({ calm, on, her }: Now, mid: T.Vector3, size: number, right: T.Vector3, { list, dots, tags }: Drawn) {
    const t = this.#t;
    const falls = !!this.#becomes && this.#waters.here;
    const goes = falls ? 1 - ease(MANY + 1.4, MANY + 2.2, t) : 1;
    const turn = new T.Quaternion().setFromAxisAngle(
      UPWARDS,
      this.#eye.yaw + (calm ? 0 : 0.25 * Math.sin(t * 0.9)),
    );
    const shape = formOf(
      this.#goal,
      this.#goal.parts.map(() => true),
    );
    const at = mid.clone();
    if (!calm) at.y += 0.05 * Math.sin(t * 1.4);
    const light = 1 + 1.3 * (1 - ease(0, 0.9, t));
    list.push({ shape, at, turn, size, show: on * goes, blur: 0, deep: 0, light });
    const named = on * ease(0.3, 0.8, t) * goes;
    tags.push({ name: this.#goal.id, at, far: 0, show: named, over: -1.5 * size });
    if (goes > 0.5) this.#made = [{ name: this.#goal.id, at, far: size * 1.3, show: named }];
    if (!calm && t < 1.3)
      for (let i = 0; i < 30; i++) {
        const r = t / 1.3;
        const a = i * 2.399;
        const far = size * (0.4 + 2.1 * (1 - (1 - r) ** 3)) * (0.6 + 0.1 * ((i * 7) % 5));
        dots.push({
          at: at
            .clone()
            .addScaledVector(right, Math.cos(a) * far)
            .add(V(0, Math.sin(a) * far - r * r * 0.5, 0)),
          size: 0.06 + 0.03 * (i % 3),
          colour: [0.75, 0.93, 1],
          show: (1 - r) * on,
        });
      }
    if (falls) {
      if (!calm) this.#swarm(shape, at, size, on, list);
      const over = ease(STAYS - 2.5, STAYS - 0.5, t);
      this.#waters.show({
        t: Math.max(0, t - FALLS),
        show: on * (calm ? ease(MANY, FALLS, t) : 1) * (1 - over),
        calm,
      });
    }
    // One goes on when it is over, or when one has seen it and walks off.
    const seen = this.#ladder.now.keeps ? KEEPS : FALLS + 5;
    if (t > STAYS || (t > seen && !this.#stone.has(her))) this.#next();
  }
  /** Small ones rise from the one that was built to where the water comes over the roof. */
  #swarm(shape: Form, at: T.Vector3, size: number, on: number, list: Drawn["list"]) {
    for (let i = 0; i < SWARM; i++) {
      const r = (this.#t - MANY - (i / SWARM) * 2.3) / 1.5;
      if (r <= 0 || r >= 1) continue;
      const k = r * r * (3 - 2 * r);
      const h = ((i * 0.618) % 1) * 2 - 1;
      const p = at.clone().lerp(V(-3.7 + h * 3.6, 13.9, -34.8), k);
      p.x += Math.sin(k * Math.PI) * h * 2.6;
      p.y += Math.sin(k * Math.PI) * 1.2;
      list.push({
        shape,
        at: p,
        turn: new T.Quaternion().setFromEuler(new T.Euler(i + r * 2, i * 2.1, i * 1.3 + r * 3)),
        size: size * mix(0.34, 0.62, k),
        show: on * ease(0, 0.12, r) * (1 - ease(0.9, 1, r)),
        blur: 0,
        deep: 0,
        light: 1.1,
      });
    }
  }
  dispose() {
    if (this.#points) this.#over?.(null);
    this.#pointing.dispose();
  }
}

const NOTHING: Tried = { middle: -1, parts: [], extra: [], free: 0, whole: false };
const LOOKS = V(-3.7, 9, -34.6);
const UPWARDS = V(0, 1, 0);
const flat = new T.Quaternion();
const single = (k: string): Form => ({ atoms: [[k, 0, 0, 0]], bonds: [] });
/** From one place to another, a little upwards on the way. */
const arc = (a: T.Vector3, b: T.Vector3, k: number) =>
  a
    .clone()
    .lerp(b, k)
    .add(V(0, Math.sin(k * Math.PI) * 0.7, 0));
