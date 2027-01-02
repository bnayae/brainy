import type { Folk } from "./folk";
import { blink } from "./patrol";

/** It was made in metres. */
export const LOOK = { tall: 1, grain: 8, line: 0.013, rim: 0.5, gloss: 0.85 };
export const FACE = { bone: "head", at: [0, 1.855, 0], size: [0.257, 0.257, 0.257], wide: 1.02 } as const;
const ease = (from: number, to: number, dt: number, quick: number) =>
  to + (from - to) * Math.exp(-dt * quick);

/** How the head of the gang rides. Its motor turns and the whip behind it waves: that is how a bacterium really swims. */
export class Boss {
  readonly folk: Folk;
  #t = 0;
  #speed = 0;
  #gone = 0;
  #spin = 0;
  #wave = 0;
  #lean = 0;
  #dive = { x: 0, v: 0 };
  #hop = { y: 0, v: 0 };
  #road = 0;
  constructor(folk: Folk) {
    this.folk = folk;
  }
  /** `speed` in metres a second, `turn` how fast it turns, `look` to which side it looks. Standing, the motor still runs. */
  step(dt: number, { speed = 0, turn = 0, look = 0, pull = 6 }) {
    const f = this.folk;
    this.#t += dt;
    const t = this.#t;
    const was = this.#speed;
    this.#speed = ease(was, speed, dt, pull);
    this.#gone += this.#speed * dt;
    this.#lean = ease(this.#lean, turn, dt, 5);
    const go = Math.min(1, this.#speed / 5);
    this.#spin += dt * (7 + this.#speed * 4);
    this.#wave += dt * (4.5 + this.#speed * 1.9);
    // The springs: it goes down in front when it brakes, and hops on the stones of the street.
    const jerk = (this.#speed - was) / Math.max(dt, 1e-3);
    const d = this.#dive;
    d.v += (-d.x * 150 - d.v * 13 - jerk * 0.9) * dt;
    d.x += d.v * dt;
    const stone = Math.floor(this.#gone / 0.83);
    const h = this.#hop;
    if (stone !== this.#road) {
      this.#road = stone;
      h.v += 0.28 * go * (0.5 + ((stone * 7919) % 13) / 13);
    }
    h.v += (-h.y * 260 - h.v * 15) * dt;
    h.y += h.v * dt;
    const shake = Math.sin(t * 61) * 0.0022;
    const pitch = Math.max(-0.12, Math.min(0.12, d.x));
    f.straight();
    f.glance(blink(t, 3, look > 0.15 ? 1 : look < -0.15 ? 2 : 0));
    f.bend("root", 0, 0, -this.#lean * 0.28);
    f.bend("body", pitch * 0.5 - h.y * 0.5, 0, 0);
    const body = f.bones.get("body");
    if (body) body.position.y += h.y + shake;
    f.bend("steer", 0, this.#lean * 0.1, 0);
    f.bend("frontW", (this.#gone / 0.445) % (Math.PI * 2));
    f.bend("rearW", (this.#gone / 0.42) % (Math.PI * 2));
    f.bend("motor", this.#spin % (Math.PI * 2));
    // The rider gives way a little later than the machine.
    const breath = Math.sin(t * 2.1);
    f.bend("hips", pitch * 0.5 + h.y * 0.8, 0, this.#lean * 0.04);
    f.bend(
      "chest",
      0.05 + pitch * 0.8 + h.y * 1.6 + breath * 0.012,
      look * 0.12,
      this.#lean * 0.06 + Math.sin(t * 1.3) * 0.012,
    );
    f.bend("neck", pitch * 0.4, look * 0.35, 0);
    f.bend(
      "head",
      -0.03 - pitch * 0.9 - h.y * 2.4 - breath * 0.012,
      look * 0.5,
      this.#lean * 0.12 + Math.sin(t * 0.9) * 0.035,
    );
    // The hands stay on the bar: what the chest does, the arms take back.
    for (const [k, s] of [
      ["L", 1],
      ["R", -1],
    ] as const) {
      const x = 0.05 + pitch * 1.3 + h.y * 2.4 + breath * 0.012;
      f.bend(`arm${k}`, -x * 0.9, -look * 0.12, s * breath * 0.008);
      f.bend(`elbow${k}`, x * 0.1, 0, 0);
      f.bend(`leg${k}`, -pitch * 0.5 - h.y * 0.8, 0, 0);
    }
    // A screw that turns, seen from the side, is a wave that runs to its end.
    for (let i = 0; i < 6; i++) {
      const a = this.#wave - i * 1.05;
      const wide = 0.12 + i * 0.075;
      f.bend(`tail${i}`, Math.sin(a) * wide * (0.7 + 0.5 * go), Math.cos(a) * wide * (0.8 + 0.5 * go), 0);
    }
  }
}
