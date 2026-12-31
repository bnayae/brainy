import { Quaternion, type Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { type Bend, type Cast, clamp, ease, in2, mix, nth, pop, Trick, V } from "./cast";
import { coral, cream, dark, glass, leafy, steel, sun, white } from "./colors";
import { ball, big, box, flat, kneel, line, loops, Rig, road, rod, SKY, type Way } from "./shared";

/** A truck with a load drives off over a road of light, tips its bed at the thing, and the load settles around it. */
export class Truck extends Trick {
  hit = 2.5;
  end = 3.15;
  n = 12;
  #way: Way | null = null;
  #seat: Vector3[] = [];
  static arrive = 1.9;
  pose(b: Bend, c: Cast) {
    const t = c.t,
      k = ease(0, 0.22, t) * (1 - ease(0.85, 1.15, t)),
      w = ease(1.1, 1.3, t) * (1 - ease(this.hit, this.hit + 0.35, t));
    kneel(b, k);
    b("Head", 0, 0, 6 * w * Math.sin(c.u * 6));
    b("Spine", -4 * w, 0, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.2, t) * (1 - ease(0.95, 1.15, t)),
      push = ease(0.66, 0.84, t),
      a = c.u * 7,
      w = ease(1.1, 1.3, t) * (1 - ease(this.hit, this.hit + 0.35, t));
    c.arm(
      "Right",
      0.24 + 0.04 * Math.sin(c.u * 22) * (1 - push),
      0.52,
      mix(0.38, 0.7, push),
      [0, 0, 1],
      [-0.3, -0.7, 0.4],
      k,
      16,
      6,
    );
    c.arm(
      "Left",
      -0.1,
      0.55 + 0.04 * Math.cos(c.u * 22),
      0.42,
      [0.4, 0, 1],
      [0.7, -0.5, 0],
      k * (1 - push),
      26,
    );
    c.arm(
      "Right",
      0.42,
      1.55 + 0.1 * Math.sin(a),
      0.3 + 0.12 * Math.cos(a),
      [0, 1, 0.2 + 0.5 * Math.cos(a)],
      [-0.3, 0.2, -1],
      w,
      14,
      5,
    );
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      r = new Rig(),
      b = box(c, 16),
      wheel = rod(c, 12),
      lamp = ball(c, 4),
      load = kit.solids("load", () => new RoundedBoxGeometry(1, 1, 1, 3, 0.1), this.n, {
        line: 0.016,
        edges: true,
      }),
      size = (c.ground ? 0.62 : 0.95) * z;
    r.s = size;
    if (!this.#way || c.ground) this.#way = road(c, 0.75, 0.32, c.ground ? 0.9 : c.size * 0.45 + 0.75 * size);
    const w = this.#way,
      go = 0.8,
      x = clamp((t - go) / (Truck.arrive - go)),
      k = x * x * (3 - 2 * x),
      hold = c.held && t >= this.hit,
      bye = hold ? 0 : ease(this.hit + 0.12, this.end - 0.05, t);
    c.once("a", 0.06, () => {
      for (let i = 0; i < 6; i++) {
        c.puff(700 + 90 * i, 0.05, 0.4, { at: i * 0.1, q: 2 });
        c.tone(150 + 22 * i, 0.08, 0.16, { at: i * 0.1, type: "square" });
      }
    });
    c.once("m", 0.72, () => {
      for (let i = 0; i < 15; i++)
        c.tone(52 + 14 * Math.sin((i / 14) * 3.14), 0.1, 0.24, { at: i * 0.08, type: "square" });
      c.puff(180, 1.2, 0.3, { to: 300, up: 0.2 });
    });
    c.once("b", Truck.arrive, () => {
      for (const i of [0, 1]) c.tone(880, 0.09, 0.09, { at: i * 0.17, type: "square" });
    });
    c.once("d", 2.16, () => {
      for (let i = 0; i < 9; i++) {
        c.puff(420 + 70 * (i % 4), 0.05, 0.42, { at: i * 0.045, q: 1.6 });
        c.tone(180 + 50 * ((i * 3) % 5), 0.06, 0.12, { at: i * 0.045 });
      }
    });
    const made = clamp((t - 0.05) / 0.66),
      K = (n: number) => made * 13 - n,
      tip = ease(1.95, 2.18, t) * (hold ? 1 : 1 - ease(this.hit + 0.02, this.hit + 0.2, t));
    w.p(k, r.p);
    const up = w.u(k);
    r.look(w.d(k), up);
    if (bye) r.p.addScaledVector(w.d(1), 0);
    r.much = 1 - in2(bye);
    r.p.addScaledVector(up, 0.015 * z + (x > 0 && x < 1 ? 0.018 * z * Math.abs(Math.sin(c.u * 26)) : 0));
    // It stands with its tail to the thing's side and tips backwards on the ground, and forwards on a wall.
    r.put(b, 0, [0, 0.2, 0], [0.42, 0.08, 1.16], dark, [0, 0, 0], K(0));
    r.put(b, 1, [0, 0.43, 0.38], [0.5, 0.42, 0.34], undefined, [0, 0, 0], K(2));
    r.put(b, 2, [0, 0.32, 0.6], [0.46, 0.2, 0.2], undefined, [0, 0, 0], K(3));
    r.put(b, 3, [0, 0.52, 0.53], [0.42, 0.19, 0.08], glass, [-0.15, 0, 0], K(4));
    r.put(b, 4, [0, 0.66, 0.36], [0.4, 0.05, 0.28], cream, [0, 0, 0], K(4.5));
    r.put(b, 5, [0, 0.22, 0.72], [0.52, 0.07, 0.06], steel, [0, 0, 0], K(5));
    r.put(b, 12, [0.262, 0.52, 0.4], [0.02, 0.17, 0.2], glass, [0, 0, 0], K(4.2));
    r.put(b, 13, [-0.262, 0.52, 0.4], [0.02, 0.17, 0.2], glass, [0, 0, 0], K(4.2));
    for (const [j, a] of [1, -1].entries())
      r.put(lamp, j, [0.16 * a, 0.32, 0.71], [0.1, 0.1, 0.06], sun, [0, 0, 0], K(5.5));
    for (let j = 0; j < 6; j++) {
      const a = j % 2 ? 1 : -1,
        q = nth([0.44, -0.2, -0.46], j >> 1);
      r.put(wheel, j, [0.25 * a, 0.13, q], [0.26, 0.12, 0.26], dark, [0, 0, 1.5708], K(6 + j * 0.4));
      r.put(wheel, 6 + j, [0.31 * a, 0.13, q], [0.12, 0.03, 0.12], sun, [0, 0, 1.5708], K(6.5 + j * 0.4));
    }
    // The bed turns on a hinge at its back.
    const bed = new Rig();
    bed.s = r.s;
    bed.much = r.much;
    bed.p.copy(r.to(0, 0.27, -0.6));
    bed.q.copy(r.q);
    bed.spin(V(1, 0, 0), -tip * 0.95);
    const P = (i: number, at: [number, number, number], s: [number, number, number], o: number) =>
      bed.put(b, i, at, s, coral, [0, 0, 0], K(o));
    P(6, [0, 0.03, 0.4], [0.52, 0.05, 0.8], 8);
    P(7, [0.25, 0.14, 0.4], [0.04, 0.22, 0.8], 8.6);
    P(8, [-0.25, 0.14, 0.4], [0.04, 0.22, 0.8], 9);
    P(9, [0, 0.16, 0.79], [0.52, 0.27, 0.04], 9.4);
    // The road is laid in front of it.
    if (t > 0.6 && !hold) {
      const h = ease(0.6, 1.5, t),
        tail = clamp(k - 0.35),
        l = 1 - ease(this.hit, this.hit + 0.3, t);
      for (const a of [0, 1])
        kit.cord(
          a,
          line(50, (s, v) => {
            const q = mix(tail, h, s);
            w.p(q, v);
            v.addScaledVector(V().crossVectors(w.d(q), w.u(q)), (a ? 0.36 : -0.36) * size);
          }),
          0.018 * z,
          l * 0.9,
          (s) => Math.min(1, s * 6),
        );
      const steps = kit.solids("dash", () => new RoundedBoxGeometry(1, 1, 1, 2, 0.2), 26, { line: 0.008 });
      for (let i = 0; i < 26; i++) {
        const q = (i + 0.5) / 26,
          s = pop((h - q) * 14) * (q > k - 0.02 ? 1 : 0);
        if (s < 0.05 || q > h) continue;
        const m = new Rig();
        m.p.copy(w.p(q));
        m.look(w.d(q), w.u(q));
        steps.put(i, m.p, m.q, V(0.07 * size * s, 0.015, 0.2 * size * s), white, 0.8);
      }
    }
    // The load: it jumps on the way, and in the end it slides out and takes its places around the thing.
    if (!this.#seat.length || c.ground)
      this.#seat = Array.from({ length: this.n }, (_, i) => c.around((i + 0.5) / this.n));
    const tints = [cream, sun, leafy, glass];
    for (let i = 0; i < this.n; i++) {
      const s = 0.17 * size,
        on = K(9.6 + i * 0.24);
      if (on <= 0) continue;
      const col = (i % 3) - 1,
        row = Math.floor((i % 9) / 3),
        lay = i >= 9 ? 1 : 0,
        base = bed.to(
          col * 0.16,
          0.14 + lay * 0.17 + 0.03 * Math.abs(Math.sin(c.u * 17 + i)) * (x > 0 && x < 1 ? 1 : 0),
          0.16 + row * 0.2 + lay * 0.1,
        );
      const f = clamp((t - 2.1 - (i % 9) * 0.02 - lay * 0.02) / 0.34),
        e = f * f * (3 - 2 * f),
        seat = V().copy(nth(this.#seat, i)).addScaledVector(c.n, 0.1),
        p = V().lerpVectors(base, seat, e);
      p.addScaledVector(c.n, Math.sin(e * Math.PI) * 0.5 * z);
      if (c.n.y < 0.5) p.y += Math.sin(e * Math.PI) * 0.35 * z;
      if (hold) p.addScaledVector(c.n, 0.12 * Math.abs(Math.sin(c.u * 7 - i * 0.52)));
      const [, fu] = flat(c.n),
        end = new Rig().look(c.n, fu).q,
        q = new Quaternion()
          .slerpQuaternions(bed.q, end, e)
          .multiply(new Quaternion().setFromAxisAngle(V(1, 0.4, 0).normalize(), Math.sin(e * Math.PI) * 4));
      const land = 1 + 0.4 * Math.sin(clamp((t - 2.44 - i * 0.005) / 0.16) * Math.PI);
      load.put(
        i,
        p,
        q,
        Math.max(
          0,
          mix(s, (c.ground ? 0.2 : 0.28) * z, e) *
            Math.min(1, on * 2) *
            (hold ? 1 : 1 - in2(clamp((t - this.hit - 0.2 - i * 0.015) / 0.3))) *
            (e >= 1 ? land : 1),
        ),
        tints[i % 4],
        0.92,
      );
    }
    c.lamp.copy(r.to(0, 0.4, 0.9));
    c.bright = 0.5 * (1 - bye);
    if (x > 0.02 && x < 1 && Math.random() < 0.6)
      kit.air.sparks(r.to(0.3 * (Math.random() < 0.5 ? 1 : -1), 0.05, -0.6), 1, {
        along: SKY,
        cone: 0.7,
        speed: [0.3, 1.3],
        life: [0.2, 0.45],
        wide: 0.012,
        fall: 4,
      });
    loops(c, 4, t, this.hit);
  }
}
