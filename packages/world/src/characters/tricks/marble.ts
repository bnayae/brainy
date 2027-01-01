import { IcosahedronGeometry, Quaternion } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { type Bend, type Cast, clamp, ease, in2, mix, nth, pop, Trick, V } from "./cast";
import { coral, cream, sun, white } from "./colors";
import { big, flat, line, loops, outline, Rig, SKY, stride, Way } from "./shared";

/** Rails snap together in the air, one flick, and a ball of light runs over them, round the loop and round the thing. */
export class Marble extends Trick {
  hit = 2.75;
  end = 3.3;
  n = 30;
  #way: Way | null = null;
  pose(b: Bend, c: Cast) {
    const t = c.t,
      k = ease(0, 0.2, t) * (1 - ease(1.02, 1.12, t)),
      f = ease(1.12, 1.2, t) * (1 - ease(1.5, 1.9, t)),
      s = Math.sin(t * 11);
    stride(b, 0.7 * k + f);
    b("Spine", 4 * k + 8 * f, 16 * s * k + 12 * f, 0);
    b("Head", -6 * k, -10 * s * k, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.16, t) * (1 - ease(0.95, 1.05, t)),
      s = t * 11;
    for (const [n, w] of [
      ["Right", 1],
      ["Left", -1],
    ] as const) {
      const p = Math.max(0, Math.sin(s) * w);
      c.arm(
        n,
        w * mix(0.34, 0.16, p),
        1.2 + 0.25 * p,
        mix(0.3, 0.6, p),
        [-0.3 * w, 0.3, 1],
        [-0.5 * w, -0.8, 0.2],
        k * (n === "Right" ? 1 : 1),
        14,
        5,
      );
    }
    const f = ease(0.98, 1.08, t) * (1 - ease(1.45, 1.75, t)),
      o = ease(1.12, 1.17, t);
    c.arm("Right", 0.34, 1.22, mix(0.34, 0.52, o), [0, 0.1, 1], [-0.8, -0.4, 0], f, mix(66, 6, o), 3);
  }
  #path(c: Cast) {
    const z = big(c),
      A = c.ahead,
      S = V().copy(A).cross(SKY),
      side = (c.to.x - c.me.x) * S.x >= -0.2 ? 1 : -1,
      a = V()
        .copy(c.me)
        .addScaledVector(S, 0.34 * c.tall)
        .addScaledVector(A, 0.55 * c.tall)
        .setY(c.me.y + 1.16 * c.tall),
      R = (c.ground ? 0.34 : 0.75) * z,
      [fs, fu] = flat(c.n),
      far = V().subVectors(c.to, a),
      m = V()
        .copy(a)
        .addScaledVector(far, c.ground ? 0.36 : 0.42)
        .setY(c.ground ? 1.0 : Math.max(1.0, mix(a.y, c.to.y, 0.3))),
      list = [
        a,
        V()
          .copy(a)
          .addScaledVector(A, 0.35 * z)
          .setY(a.y - 0.12),
      ];
    for (let i = 0; i <= 8; i++) {
      const w = (i / 8) * 6.283;
      list.push(
        V()
          .copy(m)
          .addScaledVector(S, Math.sin(w) * R * side)
          .addScaledVector(A, (i / 8 - 0.5) * 0.7 * z)
          .setY(m.y + R - Math.cos(w) * R),
      );
    }
    const r = c.ground ? 0.55 : Math.min(1.25 * z, c.size * 0.52),
      P = (w: number, q: number, o: number) =>
        V()
          .copy(c.to)
          .addScaledVector(fs, Math.cos(w) * q)
          .addScaledVector(fu, Math.sin(w) * q)
          .addScaledVector(c.n, o);
    const w0 = c.ground ? -1.9 : -2.2;
    list.push(V().lerpVectors(nth(list, list.length - 1), P(w0, r * 1.3, 0.5), 0.6));
    for (let i = 0; i <= 9; i++) {
      const q = i / 9;
      list.push(P(w0 + 0.5 + q * 6.6, r * (1.1 - 0.62 * q), 0.42 - 0.2 * q));
    }
    return new Way(list, 190);
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c);
    if (!this.#way || (c.ground && t < 1.2)) this.#way = this.#path(c);
    const w = this.#way,
      wide = (c.ground ? 0.075 : 0.13) * z,
      build = clamp((t - 0.06) / 0.92),
      n = this.n,
      bye = c.held ? 0 : clamp((t - this.hit - 0.05) / 0.45),
      go = 1.16,
      x = clamp((t - go) / (this.hit - 0.1 - go)),
      k = x ** 1.25;
    c.once("a", 0.06, () => {
      for (let i = 0; i < 15; i++) c.puff(1300 + 120 * (i % 5), 0.025, 0.26, { at: i * 0.061, q: 3 });
    });
    c.once("f", go, () => {
      c.puff(1800, 0.05, 0.4);
      const S = [0, 2, 4, 7, 9];
      for (let i = 0; i < 26; i++)
        c.tone(392 * 2 ** ((nth(S, i % 5) + 12 * Math.floor(i / 5) * 0.4) / 12), 0.12, 0.06, {
          at: (i / 26) ** 0.8 * (this.hit - 0.1 - go),
          type: "sine",
        });
    });
    c.once("h", this.hit, () => {
      c.tone(523, 0.3, 0.16, { to: 262, type: "sine" });
    });
    const ties = kit.solids("tie", () => new RoundedBoxGeometry(1, 1, 1, 2, 0.2), n, { line: 0.012 }),
      head = build * 1.02;
    for (let a = 0; a < 2; a++)
      for (let j = 0; j < 3; j++) {
        const lo = j / 3,
          hi = Math.min((j + 1) / 3, head);
        if (hi <= lo) continue;
        kit.cord(
          a * 3 + j,
          line(60, (s, v) => {
            const q = mix(lo, hi, s);
            w.p(q, v);
            const u = w.u(q);
            v.addScaledVector(V().crossVectors(w.d(q), u), a ? wide : -wide).addScaledVector(
              u,
              -2.2 * in2(clamp(bye * 1.6 - q * 0.6)) * 0,
            );
          }),
          0.022 * z,
          1 - bye,
        );
      }
    for (let i = 0; i < n; i++) {
      const q = (i + 0.5) / n,
        s = pop((head - q) * 9) * (1 - in2(clamp(bye * 1.6 - q * 0.6)));
      if (head <= q || s < 0.03) continue;
      const r = new Rig();
      r.look(w.d(q), w.u(q));
      const lit = Math.max(0, 1 - Math.abs(k - q) * 14) + (k > q ? 0.25 : 0);
      r.p.copy(w.p(q)).addScaledVector(w.u(q), -0.03 * z + 0.6 * z * (1 - Math.min(1, s)));
      ties.put(
        i,
        r.p,
        r.q,
        V(wide * 2.5 * s, 0.035 * z, 0.07 * z * (1 + 0.6 * lit)),
        nth([cream, sun, coral], i % 3),
        clamp(0.9 - 0.75 * lit, 0.1, 0.9),
      );
    }
    const o = kit.solids("marble", () => new IcosahedronGeometry(0.5, 4), 1, { line: 0.018 }),
      size = (c.ground ? 0.17 : 0.3) * z,
      P = (q: number, v = V()) => w.p(q, v).addScaledVector(w.u(q), size * 0.42),
      last = ease(this.hit - 0.12, this.hit, t),
      p =
        t < go
          ? c
              .palm("Right")
              .addScaledVector(c.fwd, 0.1)
              .lerp(P(0), ease(0.98, 1.1, t))
          : P(k);
    p.lerp(V().copy(c.to).addScaledVector(c.n, 0.12), last);
    if (c.held && t >= this.hit) p.addScaledVector(c.n, 0.22 * Math.abs(Math.sin(c.u * 6)));
    const s = pop((t - 0.9) / 0.2) * (1 - in2(bye));
    if (s > 0.02) {
      o.put(
        0,
        p,
        new Quaternion().setFromAxisAngle(V(1, 0, 0), k * 60),
        size * s * (1 + 0.5 * Math.sin(clamp((t - this.hit) / 0.25) * Math.PI)),
        white,
        0.35,
      );
      kit.air.ball(0, p, size * 1.8, 0.6 * s);
      if (k > 0.02 && k < 1 && last < 1)
        kit.cord(
          6,
          line(26, (e, v) => P(Math.max(0, k - 0.13 * (1 - e)), v)),
          size * 0.34,
          0.85,
          (e) => e * e,
        );
    }
    c.lamp.copy(p);
    c.bright = 0.7 * s;
    loops(c, 8, t, this.hit);
    if (t > this.hit) outline(c, 11, 0.04 * z, 1 - bye);
  }
}
