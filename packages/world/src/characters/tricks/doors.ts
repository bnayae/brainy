import { CapsuleGeometry, CylinderGeometry, Matrix4, Quaternion, type Vector3 } from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { type Bend, type Cast, clamp, ease, mix, nth, out3, pop, Trick, V } from "./cast";
import { night, warm } from "./colors";
import { along, big, flat, stride, wavy } from "./shared";

/** Two round doors in the air: her hand goes into the small one, and a huge one comes out of the other and taps the thing. */
export class Doors extends Trick {
  hit = 1.6;
  end = 2.55;
  #out(t: number) {
    return ease(0.72, 1.2, t) * (1 - ease(this.hit + 0.35, this.end - 0.25, t));
  }
  #poke(c: Cast) {
    return c.held && c.t >= this.hit
      ? 0.5 + 0.5 * Math.cos(c.u * 11)
      : ease(this.hit - 0.12, this.hit, c.t) * (1 - ease(this.hit + 0.08, this.hit + 0.3, c.t));
  }
  pose(b: Bend, c: Cast) {
    const k = ease(0.45, 0.8, c.t) * (1 - ease(this.hit + 0.35, this.end - 0.2, c.t));
    stride(b, k);
    b("Spine", 7 * k, 16 * k, 0);
    b("Head", -10 * k, -8 * k, 6 * k);
    b("LeftArm", 10 * k, 0, 22 * k);
  }
  hold(c: Cast) {
    const d = ease(0, 0.16, c.t) * (1 - ease(0.42, 0.55, c.t)),
      k = ease(0.5, 0.72, c.t) * (1 - ease(this.hit + 0.35, this.end - 0.2, c.t)),
      a = c.u * 9;
    const x = Math.max(d, k);
    c.arm(
      "Right",
      mix(0.3 + 0.2 * Math.cos(a), 0.3, k),
      mix(1.32 + 0.2 * Math.sin(a), 1.32, k),
      mix(0.42, 0.5 + 0.12 * this.#out(c.t) + 0.09 * this.#poke(c), k),
      [0, 0.1, 1],
      [-0.3, -1, 0],
      x,
      8,
    );
    c.point("Right", x);
  }
  #door(c: Cast, i: number, at: Vector3, n: Vector3, r: number, open: number) {
    if (open < 0.02) return;
    const s = r * Math.max(0, pop(open)),
      disc = c.kit.solids("disc", () => new CylinderGeometry(1, 1, 0.02, 40), 2, { line: 0.0 });
    disc.put(i, V().copy(at).addScaledVector(n, -0.03), along(n), V(s, 1, s), night, 0.94);
    for (let j = 0; j < 3; j++)
      wavy(
        c,
        i * 3 + j,
        V()
          .copy(at)
          .addScaledVector(n, 0.01 + 0.015 * j),
        n,
        s * nth([1.03, 0.78, 0.5], j),
        r * nth([0.075, 0.035, 0.025], j),
        1,
        nth([9, 5, 4], j),
        nth([0.035, 0.05, 0.08], j),
        c.u * nth([1.6, -2.6, 3.8], j),
      );
  }
  draw(c: Cast) {
    const { t } = c,
      z = big(c),
      shut = 1 - ease(this.end - 0.28, this.end, t),
      o = this.#out(t),
      poke = this.#poke(c),
      [s, u] = flat(c.n);
    c.once("a", 0.05, () => {
      c.tone(180, 0.5, 0.13, { to: 420, type: "sine", shake: 9 });
      c.puff(700, 0.4, 0.08, { q: 4, to: 1500 });
    });
    c.once("b", 0.42, () => c.tone(120, 0.55, 0.18, { to: 300, type: "sine", shake: 7 }));
    c.once("c", 0.75, () => c.puff(200, 0.4, 0.3, { to: 500 }));
    c.once("d", this.hit, () => {
      c.tone(90, 0.25, 0.4, { to: 60 });
      c.puff(500, 0.08, 0.4);
    });
    this.#door(
      c,
      0,
      c.at(0.3, 1.32, 0.55),
      V().copy(c.fwd).negate(),
      0.3 * c.tall,
      clamp((t - 0.08) / 0.35) * shut,
    );
    const d = c.ground
        ? V(0.35, 0.92, 0.25).normalize()
        : V().addScaledVector(s, 0.55).addScaledVector(u, 0.72).addScaledVector(c.n, 0.66).normalize(),
      S = (c.ground ? 0.85 : 1.15) * z,
      tip = 1.02 * S,
      back = (1 - o) * 1.9 * S + (1 - poke) * 0.34 * S,
      from = V()
        .copy(c.to)
        .addScaledVector(d, 2.35 * S),
      knuckle = V()
        .copy(c.to)
        .addScaledVector(d, tip + back + 0.03);
    this.#door(c, 1, from, V().copy(d).negate(), 0.85 * S, clamp((t - 0.42) / 0.35) * shut);
    c.lamp.copy(c.palm("Right"));
    c.bright = 0.6 * shut;
    if (o < 0.03) return;
    // The hand itself: it points from the door to the thing.
    const y = V().copy(d).negate(),
      x = V()
        .crossVectors(y, c.ground ? V(0, 0, 1) : c.n)
        .normalize(),
      w = V().crossVectors(x, y).normalize(),
      base = new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(x, y, w));
    const bone = c.kit.solids("bone", () => new CapsuleGeometry(0.5, 1, 6, 14), 12, { line: 0.024 }),
      palm = c.kit.solids("palm", () => new RoundedBoxGeometry(1, 1, 1, 4, 0.3), 2, { line: 0.024 });
    const far = V().subVectors(from, knuckle).dot(d),
      show = (at: Vector3) => V().subVectors(from, at).dot(d) > -0.02 * S;
    const P = (a: number, b: number, e: number) =>
      V()
        .copy(knuckle)
        .addScaledVector(x, a * S)
        .addScaledVector(y, b * S)
        .addScaledVector(w, e * S);
    const limb = (i: number, a: Vector3, b: Vector3, r: number) => {
      const m = V().lerpVectors(a, b, 0.5);
      if (!show(m)) return bone.hide(i);
      const l = a.distanceTo(b);
      bone.put(
        i,
        m,
        along(V().subVectors(b, a)),
        V(r * S * 2, Math.max(0.02, l / 2 + r * S * 0.4), r * S * 2),
      );
    };
    if (far > 0) {
      limb(0, P(-0.2, 0, 0), P(-0.2, 0.46, 0.02), 0.115);
      limb(1, P(-0.2, 0.46, 0.02), P(-0.18, 0.92, 0.0), 0.1);
      for (let i = 0; i < 3; i++) {
        const a = 0.04 + i * 0.21,
          q = 1 - i * 0.06;
        limb(2 + i * 2, P(a, -0.02, 0.02), P(a, 0.2 * q, 0.2), 0.112 * q);
        limb(3 + i * 2, P(a, 0.2 * q, 0.2), P(a, -0.1, 0.3), 0.1 * q);
      }
      limb(8, P(-0.36, -0.42, 0.08), P(-0.3, -0.08, 0.26), 0.12);
      limb(9, P(-0.3, -0.08, 0.26), P(-0.06, 0.06, 0.34), 0.1);
    }
    const m = P(0.04, -0.3, 0.02);
    if (show(m)) palm.put(0, m, base, V(0.86 * S, 0.7 * S, 0.34 * S));
    else palm.hide(0);
    const wrist = P(0.03, -0.62, 0);
    if (show(wrist)) limb(10, wrist, from, 0.24);
    else bone.hide(10);
    const cuff = P(0.03, -0.74, 0);
    if (show(cuff)) palm.put(1, cuff, base, V(0.72 * S, 0.24 * S, 0.62 * S), warm, 0.75);
    else palm.hide(1);
    const r = c.held && t >= this.hit ? (c.u * 1.75) % 1 : (t - this.hit) / 0.4;
    if (t >= this.hit && r < 1)
      for (let i = 0; i < 2; i++)
        wavy(
          c,
          8 + i,
          V().copy(c.to).addScaledVector(c.n, 0.08),
          c.n,
          (0.15 + (0.8 + 0.4 * i) * out3(r)) * z,
          0.035 * z,
          1 - r,
          3,
          0.01,
        );
  }
}
