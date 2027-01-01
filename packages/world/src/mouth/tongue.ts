import * as T from "three";
import { swing } from "./lips";
import { bell, clamp, curve, lerp, pow, smooth as sm } from "./math";
import type { Pose } from "./poses";
import { PART, Sheet } from "./sheet";

/** Into so many parts its line is cut. */
const CUTS = 120;

/** The tongue: the blade is free at the tip, and further back the body goes all the way down to the floor of the mouth. */
export class Tongue extends Sheet {
  constructor() {
    super(84, 72, { part: PART.tongue, wet: 0.75, closed: true, flip: true });
  }
  set(s: Pose) {
    const line: (readonly [z: number, y: number, far: number])[] = [];
    let long = 0;
    for (let j = 0; j <= CUTS; j++) {
      const [z, y] = curve(s.tongue, j / CUTS);
      const was = line.at(-1);
      if (was) long += Math.hypot(z - was[0], y - was[1]);
      line.push([z, y, long]);
    }
    const on = (k: number) => line[clamp(k, 0, CUTS)] as (typeof line)[number];
    const colour = new T.Color();
    for (let j = 0; j < this.rows; j++) {
      // The rows are closer together at the tip.
      const far = (j / (this.rows - 1)) ** 1.55 * long;
      const k = clamp(
        line.findIndex(([, , f]) => f >= far),
        1,
        CUTS,
      );
      const [a, b] = [on(k - 1), on(k)];
      const f = (far - a[2]) / (b[2] - a[2] || 1);
      const [z, y] = [lerp(a[0], b[0], f), lerp(a[1], b[1], f)];
      const [before, after] = [on(k - 6), on(k + 6)];
      const l = Math.hypot(after[0] - before[0], after[1] - before[1]) || 1;
      // Out of its upper side.
      const [nz, ny] = [(after[1] - before[1]) / l, -(after[0] - before[0]) / l];

      const tip = Math.sqrt(1 - (1 - clamp(far / lerp(0.95, 0.5, s.blunt))) ** 2);
      const thick =
        s.thick *
        lerp(0.5 + 0.34 * s.blunt, 1.15, sm(0.1, 2.6, far)) *
        Math.sqrt(1 - (1 - clamp(far / (0.34 + 0.08 * s.blunt))) ** 2);
      const wide = lerp(1.28 * s.narrow, 2.02, sm(0.4, 3.8, far)) * lerp(1, 0.84, sm(6, 9, far)) * tip ** 0.9;
      /** How much it is the body here, and not the free blade. */
      const body = sm(s.free, s.free + s.root, far);
      const floor = swing(lerp(-2.3, -3.3, sm(-1.5, -2.7, z)), clamp(z, -6, -1.3), s.jaw)[0];
      const under = lerp(y - ny * thick, lerp(Math.min(y - 0.35, floor), y - 0.5, sm(-1, -2.4, y)), body);
      const underZ = lerp(z - nz * thick, lerp(clamp(z - 0.15, -5.6, -1.35), z + 1.3, sm(-0.4, -2, y)), body);
      const sides = s.curl * 0.34 * sm(0.6, 2.2, far) * (1 - sm(6, 8, far));
      const groove = s.groove * 0.42 * sm(0.5, 2, far) * (1 - sm(5.5, 7.5, far));
      const string = 0.1 * sm(0.5, 1.4, far);
      for (let i = 0; i < this.cols; i++) {
        const t = (i / this.cols) * Math.PI * 2;
        const v = Math.sin(t);
        const x = pow(Math.cos(t), 0.86) * wide * lerp(1, 0.97, sm(0, -1, v));
        /** 0 is its lower side, and 1 the upper one. */
        const h = 0.5 + 0.5 * pow(v, 0.92);
        const r = x / (wide || 1);
        const out =
          sm(0.5, 1, h) * (sides * r * r - groove * bell(r, 0, 0.3)) +
          sm(0.5, 0, h) * string * bell(r, 0, 0.09);
        this.put(j, i, [x, lerp(under, y, h) + ny * out, lerp(underZ, z, h) + nz * out]);
        colour.copy(UNDER).lerp(TOP, sm(0.25, 0.72, h));
        colour.lerp(MIDDLE, bell(r, 0, 0.6) * sm(0.7, 1, h) * 0.8);
        this.paint(j, i, colour);
        this.how.set([h, far], this.point(j, i) * 4 + 2);
      }
    }
    this.done(true);
  }
}
const [TOP, MIDDLE, UNDER] = [new T.Color("#e8918b"), new T.Color("#f0a69c"), new T.Color("#d4757a")];
