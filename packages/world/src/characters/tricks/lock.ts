import { Matrix4, Quaternion } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { type Bend, type Cast, clamp, ease, mix, nth, out3, pop, Trick, V } from "./cast";
import { warm, white } from "./colors";
import { big, flat, line, stride, wavy } from "./shared";

/** Far away around the thing three rings turn as her hand turns, click into place one by one, and open. */
export class Lock extends Trick {
  hit = 1.85;
  end = 2.5;
  static clicks = [0.82, 1.2, 1.58];
  #turn(t: number, i: number) {
    const from = nth([0.35, 0.86, 1.24], i),
      to = nth(Lock.clicks, i),
      k = clamp((t - from) / (to - from)),
      e = k * k * (3 - 2 * k);
    return nth([2.4, -2.9, 2.2], i) * (1 - e) + 0.07 * Math.sin(clamp((t - to) / 0.12) * Math.PI);
  }
  #hand(t: number) {
    return Lock.clicks.reduce((a, to, i) => {
      const from = nth([0.35, 0.86, 1.24], i);
      return a + (i % 2 ? -1 : 1) * ease(from, to, t) * 1.25;
    }, 0);
  }
  pose(b: Bend, c: Cast) {
    const k = ease(0.05, 0.3, c.t) * (1 - ease(this.hit + 0.1, this.end, c.t)),
      h = this.#hand(c.t),
      p = ease(this.hit - 0.1, this.hit, c.t) * k;
    stride(b, 0.8 * k);
    b("Spine", 4 * k + 5 * p, 12 * k, -5 * h * k);
    b("Head", -6 * k, -8 * k, 7 * h * k);
  }
  hold(c: Cast) {
    const k = ease(0, 0.24, c.t) * (1 - ease(this.hit + 0.15, this.end, c.t)),
      h = this.#hand(c.t),
      o = ease(this.hit - 0.1, this.hit, c.t);
    c.arm(
      "Right",
      0.17,
      1.36,
      0.58,
      [0, mix(0.15, 0.9, o), 1 - 0.7 * o],
      [mix(-Math.cos(h) * 1, 0, o), mix(-Math.sin(h) - 0.1, 0, o), o],
      k,
      mix(38, 5, o),
      9,
    );
    c.arm("Left", -0.03, 1.26, 0.36, [0.6, 0.2, 0.8], [0.3, -0.9, 0], k * (1 - o), 40);
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      [s, u] = flat(c.n),
      R = c.ground ? 0.95 : Math.min(1.75, c.size * 0.72) * (c.upright ? 1.1 : 1),
      teeth = kit.solids("tooth", () => new RoundedBoxGeometry(1, 1, 1, 2, 0.12), 30, { line: 0.016 });
    Lock.clicks.forEach((k, i) => {
      c.once(`k${i}`, k, () => {
        c.tone(180 + 70 * i, 0.1, 0.3, { type: "square", to: 120 });
        c.puff(2400, 0.04, 0.4);
      });
    });
    c.once("a", 0.3, () => {
      for (let i = 0; i < 16; i++) c.puff(3200, 0.02, 0.09, { at: i * 0.08, q: 3 });
    });
    c.once("o", this.hit, () => {
      c.tone(110, 0.5, 0.25, { to: 220 });
      c.puff(300, 0.4, 0.25, { to: 1400 });
    });
    const come = pop((t - 0.12) / 0.35),
      hold = c.held && t >= this.hit,
      open = hold ? 0.12 + 0.12 * Math.sin(c.u * 8) : out3(clamp((t - this.hit) / 0.55)),
      bye = hold ? 0 : clamp((t - this.hit - 0.15) / 0.4),
      m = V().copy(c.to).addScaledVector(c.n, 0.12);
    if (come <= 0.02) return;
    for (let i = 0; i < 3; i++) {
      const r = R * nth([1, 0.72, 0.44], i) * come * (1 + (0.55 + 0.25 * i) * open),
        a0 = this.#turn(t, i) + (hold ? c.u * (i % 2 ? -1 : 1) : 0),
        done = t >= nth(Lock.clicks, i),
        P = (a: number, q: number) =>
          V()
            .copy(m)
            .addScaledVector(c.n, 0.05 * i)
            .addScaledVector(s, Math.sin(a) * q)
            .addScaledVector(u, Math.cos(a) * q);
      // A ring with one gap. When all the gaps stand above each other, it opens.
      kit.cord(
        i,
        line(60, (x, v) => {
          v.copy(P(a0 + 0.24 + x * (6.283 - 0.48), r));
        }),
        (0.05 - 0.008 * i) * z * (done ? 1.15 : 0.9),
        1 - bye,
      );
      const n = nth([14, 9, 5], i);
      for (let j = 0; j < n; j++) {
        const a = a0 + 0.24 + ((j + 0.5) / n) * (6.283 - 0.48),
          at = P(a, r + 0.1 * z * (i ? -1 : 1) * 0.9),
          q = new Quaternion().setFromRotationMatrix(
            new Matrix4().makeBasis(
              V().addScaledVector(s, Math.cos(a)).addScaledVector(u, -Math.sin(a)),
              V().addScaledVector(s, Math.sin(a)).addScaledVector(u, Math.cos(a)),
              c.n,
            ),
          );
        teeth.put(
          nth([0, 14, 23], i) + j,
          at,
          q,
          V(0.13 * z, 0.13 * z, 0.09 * z).multiplyScalar(Math.max(0, come * (1 - bye))),
          warm,
          done ? 0.7 : 0.15,
        );
      }
      const f = (t - nth(Lock.clicks, i)) / 0.3;
      if (f > 0 && f < 1) wavy(c, 6 + i, m, c.n, r * (1 + 0.25 * out3(f)), 0.022 * z, 1 - f, 3, 0);
    }
    {
      const f = clamp((t - nth(Lock.clicks, 2)) / 0.3);
      if (f > 0)
        teeth.put(
          29,
          V()
            .copy(m)
            .addScaledVector(c.n, 0.1)
            .addScaledVector(u, R * (0.1 + 1.35 * f * f)),
          new Quaternion().setFromAxisAngle(c.n, c.u * 5),
          0.24 * z * (1 - bye),
          white,
          0.85,
        );
    }
    c.lamp.copy(c.palm("Right"));
    c.bright = 0.5 * (1 - bye);
  }
}
