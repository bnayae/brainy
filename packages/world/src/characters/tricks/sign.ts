import { type Bend, type Cast, clamp, ease, mix, nth, out3, Trick, V } from "./cast";
import { big, SKY } from "./shared";

/** A sign is written in the air with a finger, and then it is stamped on the thing. */
export class SkySign extends Trick {
  hit = 1.75;
  end = 2.3;
  #from = V();
  pose(b: Bend, c: Cast) {
    const p = ease(1.05, 1.18, c.t) * (1 - ease(this.hit, this.end, c.t)),
      d = ease(0, 0.2, c.t) * (1 - ease(1, 1.1, c.t));
    b("Spine", -4 * d + 9 * p, -10 * d + 14 * p, 0);
    b("Head", -14 * d, 0, 0);
    b("LeftUpLeg", -20 * p, 0, 4 * p);
    b("LeftLeg", 24 * p, 0, 0);
    b("RightUpLeg", 12 * p, 0, -4 * p);
    b("RightFoot", -10 * p, 0, 0);
    b("LeftArm", 14 * d, 0, 16 * d);
  }
  static mark(s: number): [number, number][] {
    // three strokes: a ring, a three sided flower in it, and three small rings
    if (s < 1)
      return Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 + 1.57;
        return [Math.cos(a), Math.sin(a)];
      });
    if (s < 2)
      return Array.from({ length: 61 }, (_, i) => {
        const a = (i / 60) * Math.PI * 2 + 1.57,
          r = 0.5 + 0.34 * Math.cos(3 * (a - 1.57));
        return [Math.cos(a) * r, Math.sin(a) * r];
      });
    const j = s - 2,
      m = 1.57 + Math.PI / 3 + j * 2.094;
    return Array.from({ length: 21 }, (_, i) => {
      const a = (i / 20) * Math.PI * 2;
      return [Math.cos(m) * 0.62 + Math.cos(a) * 0.16, Math.sin(m) * 0.62 + Math.sin(a) * 0.16];
    });
  }
  #tip(c: Cast): [number, number] {
    const t = c.t;
    if (t < 0.55) {
      const a = clamp((t - 0.2) / 0.38);
      return nth(SkySign.mark(0), Math.round(a * 60));
    }
    return nth(SkySign.mark(1), Math.round(clamp((t - 0.6) / 0.32) * 60));
  }
  #mid(c: Cast) {
    return c.at(0.12, 1.78, 0.62);
  }
  hold(c: Cast) {
    const on = ease(0, 0.14, c.t) * (1 - ease(this.hit + 0.05, this.end, c.t)),
      push = ease(1.02, 1.16, c.t),
      back = ease(0.9, 1.0, c.t) * (1 - push),
      [x, y] = this.#tip(c);
    c.arm(
      "Right",
      mix(0.12 + 0.3 * x, 0.15, push),
      mix(1.62 + 0.3 * y, 1.4, push),
      mix(0.42 - 0.14 * back, 0.6, push),
      [0, mix(0.7, 0.9, push), mix(1, 0.3, push)],
      [-0.1, mix(-0.8, 0, push), mix(0.4, 1, push)],
      on,
      8,
      6 * push,
    );
    if (push < 0.5) c.point("Right", on);
  }
  draw(c: Cast) {
    const { air } = c.kit,
      t = c.t,
      z = big(c, 1.6);
    c.once("w", 0.12, () => {
      for (let i = 0; i < 9; i++) c.tone(520 * 1.122 ** i, 0.22, 0.05, { at: i * 0.09, type: "sine" });
      c.puff(3200, 0.8, 0.05, { q: 3 });
    });
    c.once("p", 1.08, () => c.puff(300, 0.6, 0.25, { to: 1200, up: 0.1 }));
    c.once("s", this.hit, () => {
      c.tone(220, 0.5, 0.2, { type: "sine" });
      c.puff(300, 0.16, 0.4);
    });
    const m0 = this.#mid(c);
    if (t < 1.08) this.#from.copy(m0);
    const fly = clamp((t - 1.08) / (this.hit - 1.08)),
      e = fly * fly * (3 - 2 * fly),
      mid = V().lerpVectors(t < 1.08 ? m0 : this.#from, c.to, e);
    mid.y += Math.sin(e * Math.PI) * 0.35;
    mid.addScaledVector(c.n, 0.25 * Math.sin(Math.min(1, e) * Math.PI));
    const axis = V().copy(c.fwd).negate().lerp(c.n, e).normalize(),
      size =
        mix(0.42, c.ground ? c.size * 1.7 : Math.min(1.55, c.size * 0.62), e) *
        (1 + 0.5 * Math.sin(fly * Math.PI)) *
        (t > this.hit ? 1 - 0.1 * Math.sin(clamp((t - this.hit) / 0.2) * Math.PI) : 1) *
        (e < 0.2 ? 1 : 1),
      spin = c.calm() ? 0 : 2.2 * Math.max(0, fly) * Math.PI + (c.held && t >= this.hit ? c.u : 0);
    const x = V().crossVectors(SKY, axis);
    if (x.lengthSq() < 0.05) x.set(1, 0, 0);
    x.normalize();
    const y = V().crossVectors(axis, x);
    const gone = 1 - ease(this.hit + 0.12, this.end, t),
      put = (i: number, s: number, part: number, wide: number, dir: number) => {
        if (part <= 0.02) return;
        const all = SkySign.mark(s),
          k = all.slice(0, Math.max(2, Math.round(part * all.length))),
          a = spin * dir,
          p = k.map(([u, v]) =>
            V()
              .copy(mid)
              .addScaledVector(x, (u * Math.cos(a) - v * Math.sin(a)) * size)
              .addScaledVector(y, (u * Math.sin(a) + v * Math.cos(a)) * size),
          );
        c.kit.cord(i, p, wide * (0.8 + 0.7 * e) * z, gone);
      };
    put(0, 0, clamp((t - 0.2) / 0.38), 0.024, 1);
    put(1, 1, clamp((t - 0.6) / 0.32), 0.02, -1);
    for (let i = 0; i < 3; i++) put(2 + i, 2 + i, clamp((t - 0.88 - i * 0.05) / 0.1), 0.014, -1);
    if (t < 0.95) {
      const tip = c.joint("RightHandIndex3");
      air.ball(0, tip, 0.12, 0.9);
      c.lamp.copy(tip);
      if (Math.random() < 0.5)
        air.sparks(tip, 1, {
          along: V(0, -1, 0),
          cone: 0.6,
          speed: [0.3, 1.4],
          life: [0.3, 0.6],
          wide: 0.006,
          fall: 2,
        });
    } else c.lamp.copy(mid);
    c.bright = 0.8 * gone;
    const w = (t - this.hit) / 0.45;
    if (w > 0 && w < 1)
      for (let i = 0; i < 2; i++)
        air.ring(
          6 + i,
          V().copy(c.to).addScaledVector(c.n, 0.05),
          c.n,
          size * (1 + (0.5 + 0.3 * i) * out3(w)),
          0.02 * z,
          1 - w,
        );
  }
}
