import { OctahedronGeometry, type Vector3 } from "three";
import { type Bend, type Cast, clamp, ease, in2, mix, nth, out3, pop, Trick, V } from "./cast";
import { coral, cream, sun } from "./colors";
import { along, ball, big, box, line, outline, Rig, rod, SKY, wavy } from "./shared";

/** A bow of light opens in the hand, the string is drawn, and an arrow with a head of light flies to the thing. */
export class Bow extends Trick {
  hit = 1.8;
  end = 2.5;
  #from = V();
  #way = V();
  static loose = 1.28;
  override us(t: number, c?: Cast) {
    return -0.36 * (c ? Bow.side(c) : 1) * ease(0, 0.2, t) * (1 - ease(1.5, 1.85, t));
  }
  static side(c: Cast) {
    return c.to.x - c.me.x < -0.6 ? -1 : 1;
  }
  #draw(t: number) {
    return ease(0.5, 1.02, t) * (t < Bow.loose ? 1 : 0);
  }
  pose(b: Bend, c: Cast) {
    const k = ease(0.1, 0.45, c.t) * (1 - ease(this.hit + 0.15, this.end, c.t)),
      d = this.#draw(c.t);
    b("Hips", 0, (c.ground ? -78 : -52) * k, 0);
    b("Spine", -3 * k - 3 * d, -10 * k, 0);
    b("Head", 0, 56 * k, 0);
    b("LeftUpLeg", -10 * k, 0, 13 * k);
    b("RightUpLeg", 6 * k, 0, -15 * k);
    b("RightLeg", 6 * k, 0, 0);
    b("LeftLeg", 6 * k, 0, 0);
  }
  #aim(c: Cast, v = V()) {
    if (c.ground)
      return v.copy(c.fwd).multiplyScalar(0.73).addScaledVector(c.right, 0.68).setY(0.3).normalize();
    return v.copy(c.fwd).setY(0.42).normalize();
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.28, t) * (1 - ease(this.hit + 0.15, this.end, t)),
      d = this.#draw(t),
      a = this.#aim(c),
      y = a.y,
      w = c.ground ? 0.75 : 0,
      put = (
        side: "Left" | "Right",
        r: number,
        u: number,
        f: number,
        l: [number, number, number],
        p: [number, number, number],
        m: number,
        curl: number,
      ) => {
        const [x, z] = [Math.cos(w), Math.sin(w)],
          v = (q: [number, number, number]): [number, number, number] => [
            q[0] * x + q[2] * z,
            q[1],
            -q[0] * z + q[2] * x,
          ];
        const [R, , F] = v([r, 0, f]);
        c.arm(side, R, u, F, v(l), v(p), m, curl);
      };
    put("Left", 0.06, 1.46 + 0.52 * y, 0.6 - 0.1 * Math.abs(y), [0.1, 0.25, 1], [1, 0, 0.1], k, 58);
    const after = t >= Bow.loose ? ease(Bow.loose, Bow.loose + 0.12, t) : 0,
      n = ease(0.34, 0.5, t);
    put(
      "Right",
      mix(0.04, 0.1, d) + 0.16 * after,
      1.42 + y * mix(0.42, 0.06, Math.max(d, after)),
      mix(mix(0.2, 0.47, n), 0.06, Math.max(d, after)) - 0.12 * after,
      [-0.7, 0, 1],
      [-0.7, -0.3, -0.2],
      ease(0.1, 0.4, t) * (1 - ease(this.hit + 0.15, this.end, t)),
      mix(62, 18, after),
    );
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      hand = c.palm("Left"),
      pull = c.palm("Right"),
      aim = this.#aim(c),
      S = V().copy(aim).cross(SKY).normalize(),
      U = V().crossVectors(S, aim).normalize(),
      open = pop((t - 0.12) / 0.36) * (1 - ease(this.hit + 0.25, this.end, t)),
      d = this.#draw(t),
      shake = t > Bow.loose ? Math.exp(-(t - Bow.loose) * 9) * Math.sin((t - Bow.loose) * 90) : 0;
    c.once("a", 0.12, () => {
      c.tone(330, 0.5, 0.09, { to: 660, type: "sine" });
      c.puff(900, 0.35, 0.12, { to: 2600 });
    });
    c.once("d", 0.5, () => {
      for (let i = 0; i < 7; i++) c.tone(120 + 12 * i, 0.06, 0.08, { at: i * 0.075, type: "sawtooth" });
    });
    c.once("l", Bow.loose, () => {
      c.tone(196, 0.4, 0.32, { to: 165, shake: 14 });
      c.tone(392, 0.25, 0.12, { shake: 14 });
      c.puff(2400, 0.22, 0.3, { to: 700 });
    });
    c.once("h", this.hit, () => {
      c.tone(150, 0.1, 0.4, { to: 110 });
      for (let i = 0; i < 5; i++)
        c.tone(1175 * (1 + 0.003 * i), 0.09, 0.05 - 0.008 * i, { at: 0.03 + i * 0.05 });
    });
    const long = 0.74 * c.tall,
      bend = 0.2 + 0.22 * d + 0.03 * shake,
      limb = (s: number, v: Vector3) => {
        const q = s * 2 - 1,
          e = Math.abs(q);
        return v
          .copy(hand)
          .addScaledVector(U, q * long * (1 - 0.18 * d) * open)
          .addScaledVector(aim, (-bend * e ** 1.7 + (e > 0.86 ? (e - 0.86) * 0.7 : 0)) * open + 0.02);
      };
    if (open > 0.02) {
      kit.cord(0, line(40, limb), 0.028, 1, (s) => 1.1 - 0.75 * Math.abs(s * 2 - 1));
      kit.cord(
        1,
        line(30, (s, v) => {
          limb(0.5 + (s - 0.5) * 0.62, v);
          v.addScaledVector(aim, 0.055 + 0.05 * Math.sin(s * Math.PI));
        }),
        0.016,
        open,
        (s) => Math.sin(s * Math.PI),
      );
      const [a, b] = [limb(0.03, V()), limb(0.97, V())],
        m =
          d > 0.02
            ? V().copy(pull)
            : V()
                .lerpVectors(a, b, 0.5)
                .addScaledVector(aim, 0.05 * shake);
      kit.cord(
        2,
        [...line(12, (s, v) => v.lerpVectors(a, m, s)), ...line(12, (s, v) => v.lerpVectors(m, b, s))],
        0.007,
        open,
      );
      const grip = ball(c, 4);
      for (const [i, s] of [0.02, 0.98].entries())
        grip.put(i, limb(s, V()), along(aim), 0.05 * open, sun, 0.9);
    }
    const come = pop((t - 0.4) / 0.2),
      fly = clamp((t - Bow.loose) / (this.hit - Bow.loose)),
      hold = c.held && t >= this.hit,
      bye = hold ? 0 : ease(this.hit + 0.3, this.end - 0.05, t);
    if (come <= 0.02) {
      c.lamp.copy(hand);
      c.bright = 0.5 * open;
      return;
    }
    const size = 0.7 * c.tall * mix(1, c.ground ? 1 : 1.5 * z, fly),
      r = new Rig();
    r.s = size;
    r.much = Math.min(1, come) * (1 - in2(bye));
    const nock = d > 0.02 ? pull : V().copy(hand).addScaledVector(aim, -0.2);
    if (t < Bow.loose) {
      r.p.copy(nock).addScaledVector(aim, 0.5 * size);
      r.look(V().subVectors(hand, nock).addScaledVector(aim, 0.3), U);
      this.#from.copy(r.p);
      this.#way.copy(aim);
    } else {
      const goal = V().copy(c.to).addScaledVector(c.n, 0.05),
        to = V().subVectors(goal, this.#from),
        mid = V()
          .copy(this.#from)
          .addScaledVector(this.#way, to.length() * (c.ground ? 0.45 : 0.42)),
        P = (q: number, v = V()) =>
          v
            .copy(this.#from)
            .multiplyScalar((1 - q) ** 2)
            .addScaledVector(mid, 2 * q * (1 - q))
            .addScaledVector(goal, q * q),
        e = fly,
        p = P(e),
        q = P(Math.min(1, e + 0.03)),
        dir = q.sub(p);
      if (dir.lengthSq() < 1e-6) dir.copy(P(1)).sub(P(0.97));
      dir.normalize();
      if (fly >= 1) {
        const w =
          (hold ? 0.09 : 0.16) *
          (hold ? Math.sin(c.u * 26) : Math.exp(-(t - this.hit) * 8) * Math.sin((t - this.hit) * 75));
        dir.addScaledVector(U, w).normalize();
      }
      r.look(dir, U).spin(V(0, 0, 1), fly * 14);
      r.p.copy(p).addScaledVector(dir, -0.5 * size);
      if (fly < 1 || t < this.hit + 0.18) {
        const l = fly < 1 ? 1 : 1 - (t - this.hit) / 0.18;
        for (let j = 0; j < 3; j++)
          kit.cord(
            3 + j,
            line(24, (s, v) => {
              const h = Math.max(0, fly - 0.42 * (1 - s));
              P(h, v);
              const a = h * 20 + j * 2.094;
              v.addScaledVector(S, Math.cos(a) * 0.1 * z).addScaledVector(U, Math.sin(a) * 0.1 * z);
            }),
            0.016 * z,
            l,
            (s) => s * s,
          );
      }
    }
    const stick = rod(c, 2),
      tipG = kit.solids("gem", () => new OctahedronGeometry(0.5, 0), 1, { line: 0.016 }),
      f = box(c, 4, 0.2),
      wide = mix(1, 1.4, fly);
    r.put(stick, 0, [0, 0, -0.03], [0.022 * wide, 0.86, 0.022 * wide], cream, [1.5708, 0, 0]);
    r.put(tipG, 0, [0, 0, 0.44], [0.1 * wide, 0.1 * wide, 0.2 * wide], undefined);
    for (let j = 0; j < 3; j++) {
      const a = j * 2.094 + 1.57;
      r.put(
        f,
        j,
        [Math.cos(a) * 0.045 * wide, Math.sin(a) * 0.045 * wide, -0.38],
        [0.075 * wide, 0.012, 0.16],
        coral,
        [0, 0, a],
      );
    }
    const head = r.to(0, 0, 0.44);
    kit.air.ball(0, head, 0.22 * z * (0.5 + 0.5 * d), (1 - bye) * (0.4 + 0.6 * Math.max(d, fly)));
    c.lamp.copy(head);
    c.bright = 0.7 * (1 - bye);
    const x = hold ? (c.u * 1.4) % 1 : (t - this.hit) / 0.5;
    if (t >= this.hit && x < 1)
      for (let i = 0; i < 3; i++)
        wavy(
          c,
          6 + i,
          V().copy(c.to).addScaledVector(c.n, 0.07),
          c.n,
          (0.15 + nth([0.35, 0.75, 1.2], i) * out3(x)) * z,
          0.035 * z,
          1 - x,
          3,
          0,
        );
    if (t > this.hit) outline(c, 10, 0.035 * z, hold ? 0.9 : 1 - ease(this.hit + 0.15, this.end - 0.1, t));
  }
}
