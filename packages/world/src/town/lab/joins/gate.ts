import * as T from "three";
import type { Made, Task, Three } from "../data";
import { carried, over } from "./carried";
import type { Ladder } from "./goals";
import { type Drawn, ease, mix, type Now, type Sounds, type Stage, Stone, V, type View } from "./stage";

const RAD = Math.PI / 180;
/** A stone of the street before the iron gate, and the place on the gate where the atoms meet. */
const STAND = [9.3, 18.256] as const;
const IRON = V(10.6, 2.07, 18.2);
/** From here on one is at the gate, in metres, and so far one goes until its story is over. */
const NEAR = 8.6;
const AWAY = 9.5;
/** Seconds since the press: the gate has rusted, and its story stands still. */
const RUSTS = 7.2;
const ENDS = 12;
const WARM: Three = [1, 0.72, 0.4];
const NAME = "להחליד את הברזל";

/**
 * The oxygen and the water that somebody built go along to the iron gate. There all three meet, and the gate rusts. The
 * atoms on the gate and the brown are those of the street itself (wakes.ts), and here is only what somebody does.
 */
export class Gate implements Stage {
  readonly ground = new T.Group();
  readonly quiet = "street";
  readonly dark = 0.3;
  readonly #stone = new Stone(WARM, ...STAND);
  readonly #ladder: Ladder;
  readonly #sound: (name: Sounds) => void;
  /** Seconds since they were sent to the iron, or below 0. */
  #t = -1;
  #time = 0;
  #far = 99;
  #on = false;
  #hints = 0;
  /** It is told to the end, and stays until one goes. */
  #over = false;
  #calm = false;
  readonly #eye = { x: 9, z: 12, yaw: -160, far: 9 };
  readonly #from = [V(0, 0, 0), V(0, 0, 0)];

  constructor(sound: (name: Sounds) => void, ladder: Ladder) {
    this.#sound = sound;
    this.#ladder = ladder;
    this.ground.add(this.#stone.mesh);
  }
  readonly goal = {
    id: "gate",
    name: NAME,
    drawing: "M4 21V9.500a8 8 0 0 1 16 0V21M9 21V4.800M15 21V4.800M4 12.500h16M2.500 21h19",
    at: STAND,
    sight: [STAND[0], 0.3, STAND[1]],
    hangs: [11, 4.4, 18],
  } as const;
  get open() {
    return this.#mine;
  }
  get #mine() {
    return this.#ladder.now.from === "gate" && !this.#over;
  }
  /** Where the gate is in this story, in the seconds of its own one. Null: it tells its own. */
  get story(): number | null {
    if (!(this.#mine || this.#over) || (this.#t < 0 && this.#far > AWAY)) return null;
    if (this.#t < 0) return 1.7;
    return this.#calm ? 14.9 : Math.min(14.9, 2.6 + this.#t * 1.25);
  }
  holds(x: number, z: number, was: boolean) {
    return this.#mine && Math.hypot(x - STAND[0], z - STAND[1]) < (was ? AWAY : NEAR);
  }
  view(up: boolean): View {
    const { x, z, yaw, far } = this.#eye;
    const n = ease(7, 2.5, far);
    const side = up ? 0.25 : 0.9;
    const aim = mix(0.75, 1, n);
    return {
      foot: [x + Math.cos(yaw * RAD) * side, z - Math.sin(yaw * RAD) * side],
      yaw,
      back: mix(6.4, up ? 5 : 4.4, n),
      high: mix(3.1, up ? 2.5 : 2.1, n),
      to: [mix(x, 10.9, aim), mix(2.3, up ? 2.85 : 2.5, n), mix(z, 18, aim)],
      fov: up ? 66 : 50,
    };
  }
  begin() {
    this.#hints = 0;
  }
  says(): Task {
    if (this.#t > RUSTS)
      return {
        name: "חלודה!",
        text: "ברזל, חמצן ומים יחד. זה קורה לאט, ולכן צובעים שערים.",
        act: "bring",
        ready: false,
      };
    const asks = { id: "rust", missed: false, hints: this.#hints };
    if (this.#t >= 0)
      return { name: NAME, text: "החמצן והמים מגיעים אל הברזל.", act: "bring", ready: false, asks };
    const text = this.#on
      ? "לוחצים, והם מתחברים לברזל."
      : this.#hints
        ? "השער עשוי ברזל. נעמדים על האבן שמאירה לפניו."
        : "מגלים למה ברזל מחליד. מביאים חמצן ומים אל השער.";
    return { name: NAME, text, act: "bring", ready: this.#on, asks };
  }
  /** Near the wall, where the water was built, one hears where to go with it. */
  errand({ z }: T.Vector3): Task | null {
    if (!this.#mine || z > -16) return null;
    return {
      name: NAME,
      text: "מגלים למה ברזל מחליד. הולכים עם החמצן והמים אל השער, ליד הבריכה.",
      act: "bring",
      ready: false,
    };
  }
  act() {
    if (!this.#on || this.#t >= 0) return;
    this.#t = 0;
    this.#sound("throw");
  }
  hint() {
    if (this.#t >= 0) return;
    this.#hints++;
    this.#sound("tap");
  }
  made(): Made[] {
    return [];
  }

  step({ dt, her, calm, on, here, near }: Now, out: Drawn) {
    this.#time += dt;
    this.#calm = calm;
    this.#far = Math.hypot(her.x - STAND[0], her.z - STAND[1]);
    this.#on = here && this.#t < 0 && this.#stone.has(her);
    const was = this.#t;
    if (this.#t >= 0) this.#t += calm && this.#t < RUSTS ? RUSTS : dt;
    if (was <= RUSTS && this.#t > RUSTS) {
      // It is done, also for whoever closes the street now.
      this.#sound("right");
    }
    if (this.#t > ENDS && !this.#over) {
      this.#over = true;
      this.#ladder.next();
    }
    if (this.#over && this.#far > AWAY) {
      this.#over = false;
      this.#t = -1;
    }
    this.#follow(her, dt, on);
    const mine = this.#mine;
    const time = calm ? 0 : this.#time;
    const calls = mine && this.#t < 0 && !this.#on && (near || this.#far < 20);
    this.#stone.set(
      this.#on ? 1 : calls ? (calm ? 0.8 : 0.6 + 0.35 * Math.sin(time * 3.2)) : 0,
      calls && !calm ? (time * 0.55) % 1 : -1,
      !mine ? 0 : this.#t > 3 ? 0.3 : 1,
    );
    if (!mine) return;
    const yaw = mix(this.#yawTo(her), this.#eye.yaw, on) * RAD;
    (["oxygen", "water"] as const).forEach((shape, i) => {
      const from = this.#from[i] as T.Vector3;
      if (this.#t < 0) from.copy(over(her, yaw, i, 2, time));
      const k = calm && this.#t >= 0 ? 1 : ease(0.1 + i * 0.35, 1.7 + i * 0.35, this.#t);
      const at = from
        .clone()
        .lerp(IRON.clone().add(i ? V(-0.25, 0.62, 0.5) : V(-0.3, 0.1, -0.15)), k)
        .add(V(0, Math.sin(k * Math.PI) * 0.5, 0));
      // The oxygen goes on as the atoms on the gate, and the water stays on the iron as drops.
      const show = calm && this.#t >= 0 ? 0 : i ? 1 - ease(3.4, 4.6, this.#t) : 1 - ease(1.5, 1.9, this.#t);
      carried(out, shape, at, yaw, show, 1 - ease(0, 0.15, k));
    });
    this.#drops(out.dots, calm);
    if (this.#t >= 0 || this.#on) return;
    // The way there is on the ground, all along the street.
    const many = Math.min(14, 5 + this.#far);
    for (let i = 0; i < many; i++) {
      const k = (i + (calm ? 0.5 : (time * 1.1) % 1)) / many;
      const far = Math.min(1, 6 / this.#far) * k;
      out.dots.push({
        at: V(mix(her.x, STAND[0], far), 0.1, mix(her.z, STAND[1], far)),
        size: 0.07,
        colour: WARM,
        show: ease(0.05, 0.25, k) * (1 - ease(0.85, 1, k)),
      });
    }
  }
  /** The way from somebody to the gate, in degrees, as the eye looks. */
  #yawTo(her: T.Vector3) {
    const yaw = Math.atan2(her.x - 11.2, her.z - 18.1) / RAD;
    return yaw > 90 ? yaw - 360 : yaw;
  }
  /** The eye goes behind them, and at the gate it stands so that one sees all of it. */
  #follow(her: T.Vector3, dt: number, on: number) {
    const e = this.#eye;
    const yaw = this.#far < 1 ? mix(-62, this.#yawTo(her), this.#far) : this.#yawTo(her);
    const k = on < 0.02 ? 1 : 1 - Math.exp(-dt * 3);
    e.x += (her.x - e.x) * k;
    e.z += (her.z - e.z) * k;
    e.yaw += (yaw - e.yaw) * k;
    e.far += (this.#far - e.far) * k;
  }
  /** Drops run down the bars. */
  #drops(dots: Drawn["dots"], calm: boolean) {
    const wet = calm ? 0 : ease(1.9, 3, this.#t) * (1 - ease(7, 10, this.#t));
    if (wet < 0.01) return;
    for (let i = 0; i < 24; i++) {
      const a = Math.abs(Math.sin(i * 91.7) * 437.5) % 1;
      const b = Math.abs(Math.sin(i * 37.3) * 751.3) % 1;
      const down = ((this.#t * (0.05 + 0.07 * a) + b) % 1) * 1.5;
      dots.push({
        at: V(10.55, 2.9 - down, 17.35 + 1.75 * a),
        size: 0.028 + 0.018 * b,
        colour: [0.82, 0.93, 1],
        show: wet * 0.8 * (1 - ease(1.1, 1.5, down)),
      });
    }
  }
}
