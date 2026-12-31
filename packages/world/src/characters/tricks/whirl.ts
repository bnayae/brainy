import { type Bend, type Cast, clamp, ease, in2, mix, out3, Trick, V } from "./cast";
import { warm } from "./colors";
import { along, big, leaf, line, outline, stride, turn } from "./shared";

/** One finger stirs the air, and a whirlwind runs to the thing with leaves in it, goes around it and lets go. */
export class Whirl extends Trick {
  hit = 1.75;
  end = 2.5;
  pose(b: Bend, c: Cast) {
    const t = c.t,
      k = ease(0, 0.2, t) * (1 - ease(0.72, 0.85, t)),
      p = ease(0.75, 0.9, t) * (1 - ease(this.hit, this.end, t)),
      a = c.u * 12;
    b("Hips", 0, 0, 4 * Math.sin(a) * k);
    b("Spine", 4 * Math.cos(a) * k + 9 * p, 14 * p, 5 * Math.sin(a) * k);
    b("Head", -16 * k, 0, 0);
    stride(b, p);
    b("LeftArm", 0, 0, 40 * k + 20 * p);
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.18, t),
      p = ease(0.72, 0.88, t),
      a = c.u * 12,
      x = k * (1 - ease(this.hit, this.end, t));
    c.arm(
      "Right",
      mix(0.16 + 0.14 * Math.sin(a), 0.18, p),
      mix(1.86, 1.34, p),
      mix(0.12 + 0.14 * Math.cos(a), 0.62, p),
      [0, mix(1, 0.3, p), mix(0.2, 1, p)],
      [-0.4, mix(0, -0.9, p), mix(1, 0.2, p)],
      x,
      8,
    );
    c.point("Right", x);
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      run = ease(0.72, this.hit - 0.12, t),
      bye = c.held ? 0 : clamp((t - this.hit - 0.05) / 0.6),
      up = ease(0.12, 0.7, t);
    c.once("a", 0.05, () => {
      c.puff(300, 1.9, 0.3, { to: 900, q: 2.2, up: 0.9 });
      c.puff(620, 1.7, 0.16, { to: 1700, q: 5, up: 0.8 });
    });
    const start = V()
        .copy(c.palm("Right"))
        .setY(c.floor + 1.95 * c.tall),
      goal = V()
        .copy(c.to)
        .addScaledVector(c.n, c.ground ? 0 : 0.15),
      low = V().lerpVectors(
        V(start.x, mix(start.y, c.floor, ease(0.55, 0.95, t)), start.z),
        V(goal.x, c.ground ? c.to.y : mix(c.floor, goal.y - 1.5 * z, ease(0.55, 1, run)), goal.z),
        run,
      ),
      tall = mix(0.5, c.ground ? 1.7 : 2.9 * z, ease(0.5, 1.5, t)) * up,
      n = 12;
    const wide = (k: number) =>
        (0.1 + (c.ground ? 0.6 : 0.95) * z * k ** 1.25) *
        mix(0.55, 1, ease(0.6, 1.5, t)) *
        (1 + 0.9 * out3(bye)) *
        up,
      mid = (k: number, v = V()) =>
        v
          .copy(low)
          .add(V(0.16 * Math.sin(c.u * 5 + k * 4) * k, k * tall, 0.16 * Math.cos(c.u * 5 + k * 4) * k));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.3) / n,
        m = mid(k),
        r = wide(k);
      kit.cord(
        i,
        line(40, (x, v) => {
          const a = -c.u * (9 - 3 * k) + i * 2.1 + x * 5.1;
          v.set(
            m.x + Math.cos(a) * r * (1 + 0.05 * Math.sin(3 * a)),
            m.y + (((x - 0.5) * 0.24 * tall) / n) * 3,
            m.z + Math.sin(a) * r,
          );
        }),
        (0.03 + 0.016 * k) * z,
        1 - bye,
        (x) => Math.sin(x * Math.PI) ** 0.6,
      );
    }
    const leaves = kit.solids("leaf", leaf, 26, { line: 0.012 });
    for (let i = 0; i < 18; i++) {
      const k = (i * 0.618 + c.u * 0.22) % 1,
        a = -c.u * (9 - 3 * k) + i * 2.4,
        m = mid(k),
        r = wide(k) * 1.12 + 0.05,
        d = V(-Math.sin(a), 0.3 * Math.sin(c.u * 3 + i), Math.cos(a));
      leaves.put(
        i,
        V(m.x + Math.cos(a) * r, m.y, m.z + Math.sin(a) * r),
        along(d.normalize()).multiply(turn(0, c.u * 5 + i, 0)),
        0.36 * z * up * Math.min(1, k * 6) * (1 - in2(bye)),
        i % 3 ? undefined : warm,
        0.5,
      );
    }
    c.lamp.copy(mid(0.4));
    c.bright = 0.5 * (1 - bye);
    const x = (t - this.hit) / 0.45;
    if (x > 0 && x < 1 && !c.held) outline(c, 14, 0.035 * z, 1 - x);
  }
}
