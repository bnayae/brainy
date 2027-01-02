import * as T from "three";
import type { Made, Task, Three } from "../data";
import type { Ladder } from "./goals";
import { facing } from "./ice";
import { bonds, slab } from "./slab";
import {
  type Drawn,
  ease,
  mix,
  type Now,
  type Sounds,
  type Stage,
  Stone,
  UP,
  V,
  type View,
  WALL,
} from "./stage";
import type { Waters } from "./waters";

/** Two stones of the street before the water: one sends cold, and the other heat. */
const COLD = [-3.72, -26.8469] as const;
const WARM = [-0.93, -26.3099] as const;
const BLUE: Three = [0.55, 0.9, 1];
const FIRE: Three = [1, 0.62, 0.25];
/** The middle of what one sees, between the two stones. */
const X = -2.45;
/** Seconds: what was sent on its way, water to ice or to vapour, back to water, and how long it is told what came of it. */
const WAY = 0.8;
const TURNS = 3.2;
const BACK = 1.8;
const TELLS = 6;
/** Seconds since the vapour is there until the next step begins by itself. */
const STAYS = 12;
/** Ice, water or vapour. */
type State = -1 | 0 | 1;
/** A number that is always the same for the same molecule. */
const any = (i: number, k: number) => {
  const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453;
  return s - Math.floor(s);
};

/**
 * The water that somebody built, colder and warmer. The molecules before it stay the same ones: in the cold they slow down
 * and stand in rings, and in the heat they let go of each other. One may send either, and sees what comes of it.
 */
export class Change implements Stage {
  readonly ground = new T.Group();
  readonly quiet = "wall";
  readonly dark = 0.5;
  readonly lit = ["H", "O"];
  readonly #stones = { cold: new Stone(BLUE, ...COLD), heat: new Stone(FIRE, ...WARM) };
  readonly #ladder: Ladder;
  readonly #waters: Waters;
  readonly #sound: (name: Sounds) => void;
  #state: State = 0;
  /** Where it is on the way there: -1 is ice, and 1 is vapour. */
  #is = 0;
  /** What is asked for. */
  #want: -1 | 1 = -1;
  #sends: -1 | 1 = -1;
  #way = -1;
  #on: "cold" | "heat" | null = null;
  #time = 0;
  /** Seconds since what was asked for is there, or below 0. */
  #told = -1;
  #hints = 0;
  #seen = 0;
  /** In vapour each flies straight on, from side to side. */
  readonly #fly = slab.map((_, i) => ({
    at: V(((i * 0.618) % 1) * 2 - 1, ((i + 0.5) / slab.length) * 2 - 1, any(i, 3) - 0.5),
    go: V(Math.cos(i * 2.4), Math.sin(i * 2.4), (any(i, 6) - 0.5) * 0.3),
  }));

  constructor(sound: (name: Sounds) => void, ladder: Ladder, waters: Waters) {
    this.#sound = sound;
    this.#ladder = ladder;
    this.#waters = waters;
    this.ground.add(this.#stones.cold.mesh, this.#stones.heat.mesh);
  }
  readonly goal = WALL;
  get open() {
    return this.#mine;
  }
  get #mine() {
    return this.#ladder.now.from === "change";
  }
  holds(x: number, z: number, was: boolean) {
    return this.#mine && Math.abs(x + 2.3) < (was ? 7.5 : 7) && z < (was ? -16.5 : -18.2) && z > -30;
  }
  view(up: boolean): View {
    return {
      foot: [X, -25.6],
      yaw: 0,
      back: up ? 8.3 : 6.9,
      high: up ? 2.7 : 1.8,
      to: [X, up ? 5.9 : 4.25, -33],
      fov: up ? 74 : 62,
    };
  }
  begin() {
    void this.#waters.bring();
    this.#state = this.#is = this.#hints = 0;
    this.#want = -1;
    this.#way = this.#told = -1;
  }
  /** Nothing is on its way, and nothing turns. */
  get #still() {
    return this.#way < 0 && this.#is === this.#state;
  }
  says(): Task {
    const act = this.#on ?? (this.#want < 0 ? "cold" : "heat");
    const ice = this.#want < 0;
    if (this.#told >= 0)
      return ice
        ? {
            name: "קרח!",
            text: "אותן מולקולות. בקור הן כמעט לא זזות, וכל אחת מחזיקה בשכנות שלה.",
            act,
            ready: false,
          }
        : {
            name: "אדים!",
            text: "אותן מולקולות, מהירות ורחוקות. אדים לא רואים, ורק כשהם מתקררים נוצר ענן.",
            act,
            ready: false,
          };
    const name = ice ? "להפוך את המים לקרח" : "להפוך את הקרח לאדים";
    const asks = { id: ice ? "ice-wall" : "vapour", missed: false, hints: this.#hints };
    const ready =
      this.#still && (this.#on === "cold" ? this.#state > -1 : this.#on === "heat" && this.#state < 1);
    return { name, text: this.#text(ready), act, ready, asks };
  }
  #text(ready: boolean): string {
    if (!this.#still)
      return this.#sends < 0 ? "המולקולות מאיטות, ותופסות זו את זו." : "המולקולות מאיצות, ועוזבות זו את זו.";
    if (this.#hints) {
      const way = this.#want < 0 ? "הכחולה" : "הכתומה";
      return this.#want < 0
        ? `קור מאט את המולקולות. נעמדים על האבן ${way}.`
        : `חום מזרז את המולקולות. נעמדים על האבן ${way}.`;
    }
    if (this.#want < 0 && this.#state === 1) return "נוצרו אדים. הקור מחזיר אותם למים.";
    if (this.#want > 0 && this.#state === 0) return "שוב מים. עוד קצת חום.";
    if (ready) return this.#on === "cold" ? "לוחצים, והקור יוצא לדרך." : "לוחצים, והחום יוצא לדרך.";
    return this.#want < 0 ? "האבן הכחולה שולחת קור, והכתומה שולחת חום." : "האבן הכתומה שולחת חום.";
  }
  act() {
    if (!this.says().ready || !this.#on) return;
    this.#sends = this.#on === "cold" ? -1 : 1;
    this.#way = 0;
    this.#hints = 0;
    this.#sound("throw");
  }
  hint() {
    if (this.#told >= 0) return;
    this.#hints++;
    this.#sound("tap");
  }
  made(): Made[] {
    return [];
  }

  step({ dt, her, up, calm, on, here, near }: Now, { list, dots, tags }: Drawn) {
    this.#time += dt;
    const time = calm ? 0 : this.#time;
    this.#on = here
      ? this.#stones.cold.has(her)
        ? "cold"
        : this.#stones.heat.has(her)
          ? "heat"
          : null
      : null;
    this.#turn(dt, calm);
    // Once one has seen it and walks off, or after a while, the next step waits.
    if (this.#mine && this.#want > 0 && (this.#told > STAYS || (this.#told > 0 && !here)))
      this.#ladder.next();
    this.#seen += ((this.#mine ? 1 : 0) - this.#seen) * (1 - Math.exp(-dt * 3));
    const next = this.#told < 0 && this.#still ? (this.#want < 0 ? "cold" : "heat") : null;
    for (const key of ["cold", "heat"] as const) {
      const calls = near || (here && next === key && this.#on !== key);
      this.#stones[key].set(
        this.#on === key ? 1 : calls ? (calm ? 0.8 : 0.6 + 0.35 * Math.sin(time * 3.2)) : 0.12,
        calls && !calm ? (time * 0.55) % 1 : -1,
        this.#seen * mix(0.3, 1, on),
      );
    }
    if (on <= 0.003) return;
    const ice = ease(0, 1, -this.#is);
    const gas = ease(0, 1, this.#is);
    const high = up ? 4.75 : 3.7;
    // Whoever comes finds the water already there.
    this.#waters.show({ t: this.#time + 4, show: on, calm, ice, gas, lens: high });
    const mid = V(X, high, -28.2);
    const at = this.#molecules({ time, dt, up, calm, on, ice, gas, mid }, list);
    // The same letters as water, as ice and as vapour: it is one material.
    tags.push({ name: "water", at: mid, far: up ? 1.35 : 1.5, show: on, over: up ? 2.1 : 1.75 });
    for (const [i, j] of bonds) {
      const [a, b] = [at[i], at[j]];
      const holds = ease(0.85, 1, -this.#is) * on;
      if (!a || !b || holds < 0.01) continue;
      for (const k of [0.42, 0.58])
        dots.push({ at: a.clone().lerp(b, k), size: 0.042, colour: BLUE, show: holds * 0.9 });
    }
    const [sx, sz] = this.#sends < 0 ? COLD : WARM;
    if (this.#way >= 0)
      for (let i = 0; i < 28; i++) {
        const k = this.#way / WAY - (i % 14) * 0.02;
        if (k <= 0) continue;
        const wide = k * ((i % 5) / 4);
        dots.push({
          at: V(
            mix(sx, mid.x, k) + Math.cos(i * 2.4) * wide,
            mix(1.4, mid.y, k) + Math.sin(k * Math.PI) * 0.3 + Math.sin(i * 2.4) * wide,
            mix(sz, mid.z, k),
          ),
          size: 0.05 + 0.025 * (i % 3),
          colour: i % 3 ? (this.#sends < 0 ? BLUE : FIRE) : [1, 1, 1],
          show: on * 0.85 * (1 - ease(0.85, 1.15, k)),
        });
      }
    // From the second hint on one sees the way on the ground too.
    if (here && next && this.#on !== next && this.#hints > 1) {
      const to = next === "cold" ? COLD : WARM;
      for (let i = 0; i < 9; i++) {
        const k = (i + (calm ? 0.5 : (time * 1.1) % 1)) / 9;
        dots.push({
          at: V(mix(her.x, to[0], k), 0.12, mix(her.z, to[1], k)),
          size: 0.07,
          colour: [1, 0.92, 0.72],
          show: on * ease(0.05, 0.25, k) * (1 - ease(0.85, 1, k)),
        });
      }
    }
  }
  /** What was sent comes, and the water turns. */
  #turn(dt: number, calm: boolean) {
    if (this.#way >= 0) {
      this.#way += dt;
      if (this.#way > WAY || (calm && dt > 0)) {
        this.#way = -1;
        this.#state = Math.max(-1, Math.min(1, this.#state + this.#sends)) as State;
      }
    }
    const far = this.#state - this.#is;
    const most = calm && dt > 0 ? 2 : dt / (this.#state === 0 ? BACK : TURNS);
    this.#is = Math.abs(far) <= most ? this.#state : this.#is + Math.sign(far) * most;
    if (this.#told >= 0) {
      this.#told += dt;
      if (this.#want < 0 && this.#told > TELLS) {
        this.#want = 1;
        this.#told = -1;
        this.#hints = 0;
      }
    } else if (this.#still && this.#state === this.#want) {
      this.#told = 0;
      this.#sound("right");
    }
  }
  /** The same thirteen, as water, as ice and as vapour. */
  #molecules(
    {
      time,
      dt,
      up,
      calm,
      on,
      ice,
      gas,
      mid,
    }: {
      time: number;
      dt: number;
      up: boolean;
      calm: boolean;
      on: number;
      ice: number;
      gas: number;
      mid: T.Vector3;
    },
    list: Drawn["list"],
  ): T.Vector3[] {
    const size = up ? 0.42 : 0.36;
    const [wide, high] = up ? [2.5, 2.5] : [5.2, 1.6];
    return slab.map((place, i) => {
      const { at: fly, go } = this.#fly[i] ?? { at: V(0, 0, 0), go: UP };
      if (!calm) fly.addScaledVector(go, dt * 1.5);
      for (const [axis, most] of [
        ["x", 1],
        ["y", 1],
        ["z", 0.5],
      ] as const)
        if (Math.abs(fly[axis]) > most) {
          fly[axis] = Math.sign(fly[axis]) * most;
          go[axis] = -Math.sign(fly[axis]) * Math.abs(go[axis]);
        }
      const w = time * 0.62 + i * 1.7;
      const c = (i / slab.length) * Math.PI * 2 * 2.618 + 0.13 * time;
      const q = Math.sqrt((i + 0.5) / slab.length) * 3.9 * size;
      // In water they are near each other, and slide about.
      const at = V(
        Math.cos(c) * q * 1.12 + 0.14 * Math.sin(w),
        Math.sin(c) * q * 0.86 + 0.12 * Math.cos(w * 1.3),
        (any(i, 9) - 0.5) * 0.5,
      );
      // One after the other they stand in their rings.
      const k = ease(i * 0.02, 0.72 + i * 0.02, -this.#is);
      at.lerp(V(...place.at).multiplyScalar(size), k)
        .lerp(V(fly.x * wide, fly.y * high, fly.z), gas)
        .add(mid);
      if (!calm)
        at.add(V(Math.sin(time * 19 + i), Math.cos(time * 23 + i * 2), 0).multiplyScalar(0.008 * ice));
      const spin = i * 2.1 + time * (0.5 + 1.2 * gas) * (i % 2 ? 1 : -1);
      const hand = (o: number) =>
        V(Math.cos(spin + o), Math.sin(spin + o), 0.35 * Math.sin(i * 3)).normalize();
      const turn = facing(hand(-0.91), hand(0.91)).slerp(
        facing(V(...place.hands[0]), V(...place.hands[1])),
        k,
      );
      list.push({
        shape: "water",
        at,
        turn,
        size: size * 1.05,
        show: on,
        blur: 0,
        deep: 0,
        light: 1.15 + 0.2 * gas,
      });
      return at;
    });
  }
}
