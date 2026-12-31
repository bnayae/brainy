import { DodecahedronGeometry, Euler, Quaternion } from "three";
import { type Bend, type Cast, clamp, ease, in2, mix, nth, out3, pop, Trick, V } from "./cast";
import { stone } from "./colors";
import { big, legs, line, outline, SKY, stride, wavy } from "./shared";

/** A stamp, and the stones of the ground go up and float around her, and then she sets them around the thing. */
export class Stones extends Trick {
  hit = 1.95;
  end = 2.65;
  n = 14;
  #q = Array.from({ length: 14 }, (_, i) => new Quaternion().setFromEuler(new Euler(i * 1.7, i * 2.3, i)));
  pose(b: Bend, c: Cast) {
    const t = c.t,
      l = ease(0, 0.16, t) * (1 - ease(0.18, 0.26, t)),
      d = ease(0.2, 0.28, t) * (1 - ease(0.36, 0.7, t)),
      p = ease(1.0, 1.16, t) * (1 - ease(this.hit, this.end, t));
    b("RightUpLeg", -78 * l, 0, -6 * l);
    b("RightLeg", 84 * l, 0, 0);
    legs(b, 0.5 * d);
    b("Spine", -4 * l + 9 * d + 7 * p, 0, 0);
    stride(b, p);
    b("Head", -10 * ease(0.5, 0.9, t) * (1 - p), 0, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      u = ease(0.28, 0.75, t),
      p = ease(1.0, 1.16, t),
      k = ease(0.15, 0.4, t) * (1 - ease(this.hit + 0.05, this.end, t));
    for (const [s, w] of [
      ["Right", 1],
      ["Left", -1],
    ] as const)
      c.arm(
        s,
        w * mix(0.44, 0.22, p),
        mix(mix(0.8, 1.35, u) + 0.02 * Math.sin(c.u * 4 + w), 1.35, p),
        mix(0.3, 0.6, p),
        [w * 0.4 * (1 - p), mix(0.1, 0.9, p), mix(1, 0.35, p)],
        [0, mix(1, 0, p), p],
        k,
        mix(14, 6, p),
        9,
      );
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      rock = kit.solids(
        "rock",
        () => {
          const g = new DodecahedronGeometry(1, 0);
          g.scale(1, 0.8, 0.9);
          return g;
        },
        this.n,
        { line: 0.018 },
      );
    c.once("a", 0.24, () => {
      c.tone(70, 0.4, 0.5, { to: 45 });
      c.puff(160, 0.3, 0.5);
    });
    c.once("b", 0.4, () => c.tone(82, 1.1, 0.16, { to: 165, type: "sine", up: 0.5 }));
    for (let i = 0; i < this.n; i += 2)
      c.once(`s${i}`, 1.5 + i * 0.03, () => {
        c.puff(700 + i * 60, 0.05, 0.4, { q: 2 });
        c.tone(190 + i * 12, 0.07, 0.16);
      });
    const r = (t - 0.24) / 0.6;
    if (r > 0 && r < 1)
      for (let i = 0; i < 2; i++)
        wavy(c, i, V(c.me.x, c.floor, c.me.z), SKY, 0.3 + (1.3 + 0.5 * i) * out3(r), 0.03, 1 - r, 7, 0.03);
    if (t < 0.24) return;
    c.lamp.copy(c.me).setY(c.floor + 0.5);
    c.bright = 0.6 * (1 - ease(1.2, 1.6, t));
    for (let i = 0; i < this.n; i++) {
      const a = i * 2.399 + c.u * 0.9,
        rad = (0.75 + 0.5 * ((i * 0.618) % 1)) * c.tall,
        high = c.floor + (0.5 + 1.5 * ((i * 0.37) % 1)) * c.tall,
        up = pop((t - 0.26 - i * 0.012) / 0.6),
        p = V(
          c.me.x + Math.sin(a) * rad,
          mix(c.floor - 0.25, high + 0.06 * Math.sin(c.u * 3 + i), up),
          c.me.z + Math.cos(a) * rad,
        );
      const go = clamp((t - 1.06 - i * 0.03) / 0.46),
        e = go * go * (3 - 2 * go),
        hold = c.held && t >= this.hit,
        seat = c
          .around((i + 0.5) / this.n + (hold ? 0.05 * c.u : 0))
          .addScaledVector(c.n, 0.14 + (hold ? 0.07 * Math.sin(c.u * 6 + i) : 0));
      p.lerp(seat, e);
      p.y += Math.sin(e * Math.PI) * 0.5;
      const bye = hold || c.held ? 0 : clamp((t - this.hit - 0.18 - i * 0.012) / 0.35);
      if (bye) {
        p.addScaledVector(c.n, 0.5 * bye);
        p.y -= 2.6 * bye * bye;
      }
      const q = new Quaternion()
        .setFromAxisAngle(V(Math.sin(i), 1, Math.cos(i)).normalize(), c.u * (1.6 - 1.3 * e) + i)
        .multiply(nth(this.#q, i));
      rock.put(
        i,
        p,
        q,
        (0.18 + 0.1 * ((i * 0.77) % 1)) * z * Math.min(1, up + 0.2) * (1 - in2(bye)),
        stone,
        0.86 - 0.7 * ease(0.8, 1, e),
      );
      if (go > 0 && go < 1)
        kit.cord(
          4 + i,
          line(8, (x, v) => {
            const h = Math.max(0, e - 0.16 * (1 - x));
            v.set(c.me.x + Math.sin(a) * rad, high, c.me.z + Math.cos(a) * rad).lerp(seat, h);
            v.y += Math.sin(h * Math.PI) * 0.5;
          }),
          0.02 * z,
          0.8,
          (x) => x,
        );
    }
    const x = (t - this.hit) / 0.4;
    if (x > 0 && x < 1 && !c.held)
      outline(c, 2, 0.03 * z, 1 - x, (p) => {
        p.addScaledVector(V().subVectors(p, c.to).normalize(), 0.5 * out3(x));
      });
  }
}
