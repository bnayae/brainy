import { IcosahedronGeometry, SphereGeometry } from "three";
import { type Bend, type Cast, clamp, ease, in2, mix, out3, pop, Trick, V } from "./cast";
import { blue, white } from "./colors";
import { big, flat, none, wavy } from "./shared";

/** A small cloud grows over the hand, floats over the thing, and rains light on it. */
export class Cloud extends Trick {
  hit = 1.95;
  end = 2.85;
  #from = V();
  pose(b: Bend, c: Cast) {
    const t = c.t,
      k = ease(0, 0.24, t) * (1 - ease(0.95, 1.2, t)),
      o = ease(1, 1.3, t) * (1 - ease(this.hit + 0.2, this.end, t));
    b("Spine", -7 * k, 0, 0);
    b("Head", -22 * k - 6 * o, 0, 0);
    b("LeftArm", 0, 0, 14 * k + 10 * o);
    b("LeftUpLeg", -6 * k, 0, 3 * k);
  }
  hold(c: Cast) {
    const t = c.t,
      k = ease(0, 0.24, t) * (1 - ease(this.hit + 0.2, this.end, t)),
      g = ease(0.72, 1.0, t);
    c.arm(
      "Right",
      mix(0.22, 0.26, g),
      mix(1.62, 1.5, g) + 0.03 * Math.sin(c.u * 4),
      mix(0.2, 0.52, g),
      [mix(0.5, 0, g), mix(0.3, 0.7, g), mix(0.8, 0.8, g)],
      [0, mix(1, -0.4, g), mix(0.1, 0.8, g)],
      k,
      8,
      9,
    );
  }
  draw(c: Cast) {
    const { t, kit } = c,
      z = big(c),
      puffs = kit.solids("puff", () => new IcosahedronGeometry(1, 3), 9, { line: 0.022 }),
      rain = kit.solids(
        "rain",
        () => {
          const g = new SphereGeometry(1, 10, 8);
          const p = g.getAttribute("position");
          for (let i = 0; i < p.count; i++) {
            const y = p.getY(i);
            if (y > 0) {
              p.setXYZ(i, p.getX(i) * (1 - y * 0.75), y * 2.6, p.getZ(i) * (1 - y * 0.75));
            }
          }
          g.computeVertexNormals();
          return g;
        },
        26,
        { line: 0.01 },
      );
    c.once("a", 0.12, () => {
      for (let i = 0; i < 6; i++) c.puff(260 + i * 50, 0.24, 0.13, { at: i * 0.08 });
    });
    c.once("g", 0.75, () => c.tone(220, 0.8, 0.08, { to: 330, type: "sine", up: 0.3 }));
    c.once("r", 1.3, () => {
      for (let i = 0; i < 20; i++)
        c.tone(900 + 1100 * ((i * 0.618) % 1), 0.07, 0.05, { at: i * 0.05, type: "sine", to: 1500 });
      c.puff(4200, 0.9, 0.06, { q: 0.8 });
    });
    const over = V().copy(c.palm("Right"));
    over.y += 0.42 * c.tall;
    if (t < 0.8) this.#from.copy(over);
    const top = c.ground ? 1.75 : Math.max(...c.edge.map((e) => e.y)) - c.to.y + 0.75 * z,
      go = ease(0.8, 1.35, t),
      goal = V()
        .copy(c.to)
        .addScaledVector(c.n.y > 0.5 ? V() : c.n, 0.55)
        .add(V(0, top, 0)),
      at = V().lerpVectors(this.#from, goal, go);
    at.y += Math.sin(go * Math.PI) * 0.5;
    at.x += 0.06 * Math.sin(c.u * 2.2);
    const s = (c.ground ? 0.5 : 0.62) * z * mix(0.62, 1, go),
      bye = c.held ? 0 : clamp((t - this.hit - 0.3) / 0.5),
      B: [number, number, number, number][] = [
        [0, 0.1, 0, 0.62],
        [-0.66, 0, 0.05, 0.44],
        [0.68, 0.02, 0, 0.47],
        [-0.3, 0.36, -0.1, 0.44],
        [0.33, 0.4, -0.05, 0.4],
        [-1.08, -0.1, 0, 0.27],
        [1.1, -0.08, 0.05, 0.28],
        [0.25, -0.12, 0.3, 0.42],
        [-0.3, -0.14, 0.28, 0.4],
      ];
    B.forEach(([x, y, w, r], i) => {
      const g = pop((t - 0.12 - i * 0.045) / 0.4) * (1 - in2(clamp(bye * 1.5 - i * 0.05))),
        b = 1 + 0.05 * Math.sin(c.u * 3 + i);
      if (g > 0.02)
        puffs.put(i, V(at.x + x * s, at.y + y * s, at.z + w * s), none, r * s * g * b, white, 0.8);
    });
    c.lamp.copy(at);
    c.bright = 0.5 * (1 - bye);
    if (t > 1.28)
      for (let i = 0; i < 26; i++) {
        const born = 1.28 + ((i * 0.618) % 1) * 0.5,
          k0 = (c.u - born) / 0.5,
          k = k0 % 1;
        if (k0 < 0 || (bye > 0 && Math.floor(k0) * 0.5 + born > this.hit + 0.35)) continue;
        const x = (((i * 7) % 26) / 25 - 0.5) * 2.1 * s,
          w = (((i * 11) % 26) / 25 - 0.5) * 0.7 * s,
          fall = V(at.x + x, at.y - 0.3 * s - (top - 0.1 + (c.ground ? 0 : 0.2)) * k ** 1.3, at.z + w);
        rain.put(i, fall, none, 0.055 * z * Math.min(1, k * 8) * (1 - bye), blue, 0.55);
      }
    for (let i = 0; i < 3; i++) {
      const k = (c.u * 1.6 + i / 3) % 1;
      if (t > 1.6 && bye < 1)
        wavy(
          c,
          i,
          V()
            .copy(c.to)
            .addScaledVector(c.n, 0.07)
            .addScaledVector(flat(c.n)[0], (i - 1) * 0.4 * z),
          c.n,
          0.08 + 0.42 * out3(k) * z,
          0.022 * z,
          (1 - k) * (1 - bye),
          3,
          0.02,
        );
    }
  }
}
