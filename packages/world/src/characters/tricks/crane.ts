import { BoxGeometry, Quaternion } from "three";
import { type Bend, type Cast, clamp, ease, in2, mix, pop, Trick, V } from "./cast";
import { coral, cream, dark, glass, steel, sun } from "./colors";
import { big, box, loops, outline, Rig, SKY, stride } from "./shared";

/** A crane goes up floor by floor, swings round, and lowers the shape of the thing exactly onto it. */
export class Crane extends Trick {
  hit = 2.7;
  end = 3.35;
  #swing(t: number) {
    const k = clamp((t - 1.0) / 0.95);
    return 1 - k * k * (3 - 2 * k);
  }
  pose(b: Bend, c: Cast) {
    const k = ease(0, 0.25, c.t) * (1 - ease(this.hit, this.end, c.t)),
      s = this.#swing(c.t) - 0.5;
    stride(b, 0.5 * k);
    b("Spine", 5 * k, -8 * s * k, 0);
    b("Head", -16 * ease(0.4, 0.8, c.t) * k, 14 * s * k, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.22, t) * (1 - ease(this.hit + 0.05, this.end - 0.1, t)),
      up = ease(0.1, 0.9, t),
      s = this.#swing(t) - 0.5,
      low = ease(2.05, this.hit, t);
    c.arm(
      "Right",
      0.2 + 0.09 * s,
      mix(mix(0.95, 1.3, up), 1.02, low) + 0.02 * Math.sin(c.u * 18),
      0.46,
      [0, 0.3, 1],
      [-1, 0, 0],
      k,
      64,
    );
    c.arm("Left", -0.2 + 0.11 * s, 1.12 + 0.05 * Math.sin(t * 5), 0.46, [0, 0.3, 1], [1, 0, 0], k, 64);
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      size = (c.ground ? 0.34 : 0.62) * z,
      top = Math.max(c.ground ? 1.75 : 3.2, c.to.y - c.floor + 1.7 * (c.ground ? 0.7 : z)),
      n = Math.round(clamp(top / size, 4, 9)),
      h = top / n,
      frame = kit.solids("frame", () => new BoxGeometry(1, 1, 1), 24, { edges: true, line: 0.016 }),
      b = box(c, 8),
      bye = c.held ? 0 : ease(this.hit + 0.2, this.end - 0.05, t);
    const A = c.ahead,
      S = V().copy(A).cross(SKY),
      foot = c.ground
        ? V().copy(c.to).addScaledVector(S, 1.05).addScaledVector(A, 0.35).setY(c.floor)
        : V()
            .copy(c.to)
            .addScaledVector(c.n, Math.min(2.6 * z, c.far * 0.45))
            .addScaledVector(S, (c.to.x > 0.5 ? -1 : 1) * (c.size * 0.55 + 0.8 * z))
            .setY(c.floor);
    c.once("a", 0.12, () => {
      for (let i = 0; i < n; i++) {
        c.puff(500 + 60 * i, 0.05, 0.4, { at: i * (0.8 / n), q: 2 });
        c.tone(131 * 1.122 ** i, 0.12, 0.18, { at: i * (0.8 / n), type: "square" });
      }
    });
    c.once("s", 1.0, () => {
      c.tone(98, 0.95, 0.13, { to: 147, type: "sawtooth", up: 0.15 });
      c.puff(400, 0.9, 0.08, { q: 5 });
    });
    c.once("l", 2.05, () => {
      for (let i = 0; i < 10; i++) c.puff(1700, 0.02, 0.2, { at: i * 0.06, q: 5 });
      c.tone(147, 0.6, 0.1, { to: 87, type: "sawtooth" });
    });
    c.once("h", this.hit, () => {
      c.tone(82, 0.3, 0.45, { to: 60 });
      c.puff(1500, 0.06, 0.35);
    });
    const kids = (i: number) => clamp((t - 0.12 - i * (0.8 / n)) / 0.24),
      gone = (i: number) => 1 - in2(clamp(bye * 1.7 - (1 - i / n) * 0.6));
    const q0 = new Rig().look(A, SKY).q;
    b.put(
      0,
      V()
        .copy(foot)
        .setY(c.floor + 0.06 * z),
      q0,
      V(size * 1.5, 0.12 * z, size * 1.5).multiplyScalar(Math.max(0.001, pop((t - 0.05) / 0.2) * gone(0))),
      dark,
      0.9,
    );
    for (let i = 0; i < n; i++) {
      const k = kids(i);
      if (k <= 0) continue;
      const g = gone(i),
        y = c.floor + 0.1 * z + (i + 0.5) * h - (1 - pop(k)) * h;
      frame.put(
        i,
        V(foot.x, y, foot.z),
        new Quaternion().setFromAxisAngle(SKY, (1 - pop(k)) * 1.6).multiply(q0),
        V(size * 0.62 * g, h * 0.97, size * 0.62 * g),
        i % 2 ? cream : sun,
        0.92,
      );
    }
    const head = V(foot.x, c.floor + 0.1 * z + top + 0.14 * z, foot.z),
      up = pop((t - 0.86) / 0.24);
    if (up <= 0.02) {
      c.lamp.copy(foot).setY(c.floor + t * 2);
      c.bright = 0.4;
      return;
    }
    // The arm: from the side of her, round to the thing.
    const want = Math.atan2(c.to.x + c.n.x * 0.12 - head.x, c.to.z + c.n.z * 0.12 - head.z),
      home = Math.atan2(c.me.x - head.x, c.me.z - head.z);
    let turn = home - want;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    if (Math.abs(turn) > 2.6) turn = 2.6 * Math.sign(turn);
    const s = this.#swing(t),
      yaw = want + turn * 0.8 * s,
      dir = V(Math.sin(yaw), 0, Math.cos(yaw)),
      reach = Math.hypot(c.to.x - head.x, c.to.z - head.z),
      r = new Rig();
    r.p.copy(head);
    r.look(dir, SKY);
    const g = gone(n);
    r.put(b, 1, [0, 0.02 * z, 0], [size * 0.95 * g, 0.34 * z * g, size * 0.95 * g], undefined, [0, 0, 0], up);
    r.put(
      b,
      2,
      [size * 0.42, 0.06 * z, size * 0.36],
      [size * 0.3 * g, 0.24 * z * g, size * 0.4 * g],
      glass,
      [0, 0, 0],
      up,
    );
    r.put(b, 3, [0, 0, -size * 1.5], [size * 0.62 * g, 0.42 * z * g, size * 0.55 * g], coral, [0, 0, 0], up);
    r.put(b, 4, [0, 0.12 * z, -size * 0.8], [0.12 * z * g, 0.1 * z * g, size * 1.5], steel, [0, 0, 0], up);
    const parts = 6,
      grow = ease(0.92, 1.2, t) * g;
    for (let i = 0; i < parts; i++) {
      const l = (reach + 0.35 * z) / parts;
      const k = clamp(grow * parts - i);
      if (k > 0.02)
        frame.put(
          12 + i,
          r.to(0, 0.12 * z, (i + k * 0.5) * l),
          r.q,
          V(0.24 * size * g, 0.24 * size * g, l * k * 0.98),
          i % 2 ? sun : cream,
          0.92,
        );
    }
    const mast = r.to(0, 0.12 * z + 0.62 * size, 0);
    if (grow > 0.9) {
      kit.cord(0, [mast, r.to(0, 0.16 * z, reach * 0.75)], 0.012 * z, g);
      kit.cord(1, [mast, r.to(0, 0.16 * z, -size * 1.4)], 0.012 * z, g);
    }
    // The shape hangs on the hook and swings a little less all the time.
    const hang = V().copy(c.to).addScaledVector(c.n, 0.1),
      trolley = r.to(0, 0, reach * mix(0.55, 1, ease(1.1, 1.9, t))),
      low = ease(2.05, this.hit, t),
      hold = c.held && t >= this.hit,
      wob =
        Math.sin((t - 1) * 6.5) * 0.34 * ease(1.0, 1.3, t) * (1 - ease(1.7, 2.5, t)) +
        (hold ? 0.06 * Math.sin(c.u * 5) : 0),
      drop = mix((c.ground ? 0.5 : 0.75) * z, trolley.y - hang.y, low),
      at = V(trolley.x, trolley.y - drop, trolley.z).addScaledVector(
        V().crossVectors(SKY, dir),
        wob * z * 0.6,
      );
    at.lerp(hang, low * low);
    if (hold) at.addScaledVector(c.n, 0.1 + 0.1 * Math.sin(c.u * 6));
    const have = pop((t - 1.0) / 0.3),
      small = mix(0.55, 1, low) * have,
      away = t > this.hit && !hold ? clamp((t - this.hit - 0.12) / 0.4) : 0,
      hook = V()
        .copy(at)
        .lerp(trolley, 0.8 * away);
    if (c.n.y < 0.5) hook.y += c.size * 0.36 * small * (1 - away);
    else hook.y += 0.3 * (1 - away * 0.5);
    if (have > 0.02) {
      kit.cord(2, [trolley, hook], 0.011 * z, g);
      r.put(b, 5, [0, 0, 0], [0.001, 0.001, 0.001]);
      b.put(6, hook, r.q, 0.13 * z * g, steel, 0.9);
      const slant = c.n.y > 0.5 ? (1 - low) * 0.25 : 0;
      outline(c, 3, 0.05 * z, t < this.hit || hold ? 1 : 1 - ease(this.hit + 0.25, this.end, t), (p) => {
        p.sub(c.to).multiplyScalar(small);
        p.y += p.x * wob * 0.5 + p.z * slant;
        p.add(at);
        if (low >= 1) p.addScaledVector(c.n, 0.0);
      });
      if (away < 0.05)
        for (let i = 0; i < 3; i++) {
          const e = c
            .around(i / 3 + 0.05)
            .sub(c.to)
            .multiplyScalar(small)
            .add(at);
          kit.cord(5 + i, [hook, e], 0.008 * z, 0.9);
        }
    }
    c.lamp.copy(at);
    c.bright = 0.6 * g;
    loops(c, 10, t, this.hit);
  }
}
