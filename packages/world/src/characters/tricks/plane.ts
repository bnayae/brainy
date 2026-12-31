import { type Bend, type Cast, clamp, ease, in2, mix, nth, Trick, V } from "./cast";
import { coral, cream, glass, sun } from "./colors";
import { ball, big, box, flat, line, loops, outline, Rig, SKY, stride, Way } from "./shared";

/** A plane is put together in the hands, wound up, thrown, makes a loop and lands its light on the thing. */
export class Plane extends Trick {
  hit = 2.35;
  end = 3.0;
  #way: Way | null = null;
  #from = V();
  pose(b: Bend, c: Cast) {
    const t = c.t,
      w = ease(0.82, 0.98, t) * (1 - ease(1.02, 1.12, t)),
      f = ease(1.02, 1.12, t) * (1 - ease(1.4, 1.8, t)),
      look = ease(1.2, 1.5, t) * (1 - ease(this.hit, this.end, t));
    b("Hips", 0, -16 * w + 12 * f, 0);
    b("Spine", 10 * ease(0, 0.2, t) * (1 - ease(0.7, 0.85, t)) - 6 * w + 14 * f, -26 * w + 22 * f, 0);
    b("Head", 12 * ease(0, 0.2, t) * (1 - ease(0.75, 0.9, t)) - 16 * look, 16 * w - 12 * f, 0);
    stride(b, 0.4 * w + f);
    b("LeftArm", -34 * w + 10 * f, 0, 30 * (w + f));
  }
  hold(c: Cast) {
    const t = c.t,
      make = ease(0, 0.18, t) * (1 - ease(0.78, 0.9, t)),
      jig = 0.03 * Math.sin(c.u * 24) * ease(0.1, 0.2, t) * (1 - ease(0.5, 0.6, t)),
      wind = ease(0.56, 0.62, t) * (1 - ease(0.78, 0.84, t)),
      a = c.u * 20;
    c.arm(
      "Left",
      mix(0.2, 0.3, wind) + jig + 0.05 * Math.cos(a) * wind,
      1.34 + 0.05 * Math.sin(a) * wind,
      mix(0.4, 0.5, wind),
      [0.5, 0.1, 1],
      [1, 0.2, 0],
      make,
      30,
    );
    const back = ease(0.8, 0.98, t),
      go = ease(1.0, 1.1, t);
    c.arm(
      "Right",
      mix(0.52, 0.34, back),
      mix(mix(1.26, 1.62, back), 1.42, go) - jig,
      mix(mix(0.3, -0.06, back), 0.62, go),
      [-0.2 * (1 - back), 0.35 * back, 1],
      [mix(-0.6, -0.4, back), mix(0.8, 0, back), 0.2],
      ease(0, 0.18, t) * (1 - ease(1.25, 1.6, t)),
      mix(34, 8, go),
      5,
    );
  }
  static model(c: Cast, r: Rig, made: number, prop: number) {
    const b = box(c, 14),
      o = ball(c, 6),
      k = (n: number) => made * 9 - n;
    r.put(b, 0, [0, 0, 0], [0.2, 0.22, 0.98], undefined, [0, 0, 0], k(0));
    r.put(o, 0, [0, 0, 0.5], [0.24, 0.26, 0.34], cream, [0, 0, 0], k(1));
    r.put(b, 1, [0, 0, -0.52], [0.12, 0.14, 0.34], undefined, [0.1, 0, 0], k(1));
    r.put(b, 2, [0.42, 0.05, 0.12], [0.72, 0.05, 0.34], cream, [0, 0.1, 0.08], k(2));
    r.put(b, 3, [-0.42, 0.05, 0.12], [0.72, 0.05, 0.34], cream, [0, -0.1, -0.08], k(2.5));
    r.put(b, 4, [0.76, 0.08, 0.09], [0.12, 0.07, 0.3], coral, [0, 0.1, 0.08], k(3.4));
    r.put(b, 5, [-0.76, 0.08, 0.09], [0.12, 0.07, 0.3], coral, [0, -0.1, -0.08], k(3.8));
    r.put(b, 6, [0, 0.03, -0.62], [0.52, 0.04, 0.17], cream, [0, 0, 0], k(4.4));
    r.put(b, 7, [0, 0.17, -0.64], [0.045, 0.27, 0.2], coral, [-0.35, 0, 0], k(5));
    r.put(o, 1, [0, 0.13, 0.1], [0.17, 0.18, 0.32], glass, [0, 0, 0], k(5.6));
    for (const j of [0, 1])
      r.put(b, 8 + j, [0, 0, 0.69], [0.07, 0.66, 0.025], sun, [0, 0, prop + j * 1.57], k(6.4));
    r.put(o, 2, [0, 0, 0.69], [0.1, 0.1, 0.12], coral, [0, 0, 0], k(6.8));
  }
  #path(c: Cast) {
    const z = big(c),
      a = V().copy(this.#from),
      A = c.ahead,
      S = V().copy(A).cross(SKY),
      side = (c.to.x - c.me.x) * S.x >= -0.2 ? 1 : -1,
      R = (c.ground ? 0.42 : 0.85) * z,
      m = V().lerpVectors(a, c.to, c.ground ? 0.4 : 0.36);
    m.y = Math.max(a.y, c.ground ? 1.35 : c.to.y * 0.55) + R;
    const list = [
      a,
      V()
        .copy(a)
        .addScaledVector(A, 0.45 * z)
        .setY(mix(a.y, m.y - R, 0.4)),
    ];
    for (let i = 0; i <= 8; i++) {
      const w = (i / 8) * 6.283;
      list.push(
        V()
          .copy(m)
          .addScaledVector(S, Math.sin(w) * R * side)
          .addScaledVector(A, (i / 8 - 0.5) * 0.7 * z)
          .setY(m.y - Math.cos(w) * R),
      );
    }
    const e = V().copy(c.to).addScaledVector(c.n, 0.3);
    list.push(
      V()
        .lerpVectors(nth(list, list.length - 1), e, 0.5)
        .addScaledVector(S, 0.4 * z * side)
        .setY(Math.max(m.y - R, e.y) + (c.ground ? 0.1 : 0.4)),
      e,
    );
    return new Way(list, 150);
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      r = new Rig(),
      hand = c.palm("Right"),
      fly = 1.06;
    r.s = 0.62 * (c.ground ? 0.85 : z * (t > 1.06 && c.upright ? mix(1, 1.45, ease(1.06, 1.4, t)) : 1));
    c.once("a", 0.06, () => {
      for (let i = 0; i < 7; i++) {
        c.puff(1500 + 260 * i, 0.04, 0.26, { at: i * 0.075, q: 3 });
        c.tone(392 * 1.122 ** i, 0.07, 0.07, { at: i * 0.075, type: "square" });
      }
    });
    c.once("w", 0.58, () => {
      for (let i = 0; i < 6; i++) c.puff(2600, 0.025, 0.14, { at: i * 0.04, q: 4 });
    });
    c.once("f", 0.95, () => {
      c.tone(74, 1.5, 0.13, { to: 128, type: "sawtooth", shake: 21, up: 0.12 });
      c.tone(148, 1.5, 0.05, { to: 260, type: "square", shake: 21, up: 0.12 });
      c.puff(600, 1.4, 0.1, { to: 1700, up: 0.4 });
    });
    c.once("h", this.hit, () => {
      for (const [i, f] of [784, 1046].entries()) c.tone(f, 0.25, 0.1, { at: i * 0.09, type: "sine" });
    });
    const S = c.ahead.cross(SKY);
    if (t < fly) {
      r.p
        .copy(hand)
        .addScaledVector(S, -0.1 * ease(0.8, 0.98, t))
        .add(V(0, 0.12 * r.s + 0.06, 0));
      const back = ease(0.8, 0.98, t);
      r.look(
        V()
          .copy(c.fwd)
          .lerp(V().copy(S).multiplyScalar(-1), 0.75 * (1 - back))
          .setY(0.12 + 0.3 * back),
        SKY,
      );
      r.much = mix(0.8, 1, back);
      this.#from.copy(r.p);
      Plane.model(c, r, clamp((t - 0.04) / 0.62), c.u * 34 * ease(0.56, 0.9, t));
      c.lamp.copy(r.p);
      c.bright = 0.5;
      return;
    }
    if (!this.#way || c.ground) this.#way = this.#path(c);
    const w = this.#way,
      x = clamp((t - fly) / (this.hit - fly)),
      k = 0.75 * x + 0.25 * x * x,
      hold = c.held && t >= this.hit,
      bye = hold ? 0 : clamp((t - this.hit) / (this.end - this.hit)),
      [fs, fu] = flat(c.n);
    w.p(k, r.p);
    r.look(w.d(k), w.u(k));
    if (k < 1) r.spin(V(0, 0, 1), 0.5 * Math.sin(k * 9));
    const turnS = c.ground ? 0.55 : Math.min(1.3, c.size * 0.55);
    if (hold) {
      const a = c.u * 4.2;
      r.p
        .copy(c.to)
        .addScaledVector(c.n, c.ground ? 0.75 : 0.7)
        .addScaledVector(fs, Math.cos(a) * turnS)
        .addScaledVector(fu, Math.sin(a) * turnS);
      r.look(
        V().addScaledVector(fs, -Math.sin(a)).addScaledVector(fu, Math.cos(a)),
        V()
          .copy(c.n)
          .addScaledVector(fs, -0.6 * Math.cos(a))
          .addScaledVector(fu, -0.6 * Math.sin(a)),
      );
    }
    if (bye) {
      const d = V().copy(c.n).multiplyScalar(0.7).addScaledVector(SKY, 1).addScaledVector(S, 0.5).normalize();
      r.p.addScaledVector(d, 2.6 * z * in2(bye));
      r.look(w.d(1).lerp(d, Math.min(1, bye * 2)), SKY).spin(V(0, 0, 1), bye * 5);
      r.much = 1 - in2(bye);
    }
    Plane.model(c, r, 1, c.u * 40);
    c.lamp.copy(r.p);
    c.bright = 0.6 * (1 - bye);
    if (!hold && !bye)
      for (let j = 0; j < 2; j++)
        kit.cord(
          j,
          line(44, (s, v) => {
            const h = Math.max(0, k - 0.3 * (1 - s));
            w.p(h, v);
            const side = V().crossVectors(w.d(h), w.u(h));
            v.addScaledVector(side, (j ? 0.7 : -0.7) * r.s * Math.min(1, h * 9));
          }),
          0.02 * z,
          0.95,
          (s) => s * s,
        );
    if (x > 0 && Math.random() < 0.7 && !bye)
      kit.air.sparks(r.to(0, 0, -0.7), 1, {
        cone: 0.4,
        speed: [0.2, 0.9],
        life: [0.3, 0.6],
        wide: 0.012,
        fall: -0.5,
      });
    loops(c, 4, t, this.hit);
    if (t > this.hit) outline(c, 8, 0.035 * z, 1 - ease(this.hit + 0.2, this.end - 0.1, t));
  }
}
