import { type Bend, type Cast, clamp, ease, in2, mix, out3, Trick, V } from "./cast";
import { big, empty, outline, SKY, wavy } from "./shared";

/** Two fists meet, and the sound of it stands in the air as rings until the thing itself rings along. */
export class Rings extends Trick {
  hit = 1.75;
  end = 2.45;
  pose(b: Bend, c: Cast) {
    const a = ease(0, 0.34, c.t) * (1 - ease(0.42, 0.5, c.t)),
      s = ease(0.42, 0.5, c.t) * (1 - ease(this.hit + 0.1, this.end, c.t)),
      q = Math.sin(c.u * 40) * 0.5 * s;
    b("Spine", -9 * a + 9 * s, 0, 0);
    b("Spine2", -6 * a + 5 * s + q, 0, 0);
    b("LeftUpLeg", -22 * s, 0, 12 * s);
    b("LeftLeg", 26 * s, 0, 0);
    b("RightUpLeg", 8 * s, 0, -12 * s);
    b("RightLeg", 8 * s, 0, 0);
    b("RightFoot", -12 * s, 0, 0);
    b("Head", -6 * a + 4 * s, 0, 0);
  }
  hold(c: Cast) {
    const on = ease(0, 0.2, c.t) * (1 - ease(this.hit + 0.15, this.end, c.t)),
      wide = mix(mix(0.2, 0.52, ease(0.05, 0.36, c.t)), 0.05, in2(clamp((c.t - 0.42) / 0.08))),
      after = ease(0.62, 0.9, c.t);
    const j = c.t > 0.5 ? Math.sin(c.u * 44) * 0.008 : 0;
    for (const [s, w] of [
      ["Right", 1],
      ["Left", -1],
    ] as const)
      c.arm(
        s,
        w * mix(wide + j, 0.13, after),
        1.2,
        0.36 + 0.08 * after,
        [0, mix(0.1, 0.9, after), mix(1, 0.4, after)],
        [-w * (1 - after), 0, after + 0.001],
        on,
        mix(74, 10, after),
        6 * after,
      );
  }
  draw(c: Cast) {
    const t = c.t,
      gone = 1 - ease(this.hit + 0.02, this.end - 0.1, t),
      z = big(c, 1.6);
    c.once("pull", 0.05, () => {
      c.tone(98, 0.5, 0.12, { to: 130, up: 0.2 });
    });
    c.once("clap", 0.5, () => {
      for (const [f, l] of [
        [98, 0.3],
        [196, 0.16],
        [294, 0.1],
        [441, 0.07],
      ] as const)
        c.tone(f, 1.7, l, { type: "sine", shake: 5.5 });
      c.puff(180, 0.2, 0.3);
    });
    const mid = c.at(0, 1.2, 0.42);
    if (t < 0.52) {
      // strings between the hands
      const [a, b] = [c.palm("Left"), c.palm("Right")],
        k = ease(0.08, 0.35, t);
      for (let i = 0; i < 3; i++) {
        const p = empty(24).map((v, j) => {
          const s = j / 23;
          return v
            .lerpVectors(a, b, s)
            .add(
              V(
                0,
                (i - 1) * 0.07 + Math.sin(s * Math.PI * (i + 1)) * Math.sin(c.u * 26 + i * 2) * 0.06 * k,
                0,
              ),
            );
        });
        c.kit.cord(i, p, 0.012, k);
      }
      c.lamp.copy(mid);
      c.bright = k * 0.7;
      return;
    }
    const way = V().subVectors(c.to, mid),
      long = way.length();
    way.normalize();
    const front = c.held && c.t >= this.hit ? 1 : (t - 0.5) / (this.hit - 0.62),
      n = Math.round(clamp(long / 0.85, 4, 9));
    for (let i = 0; i < n; i++) {
      const k = (i + 0.35) / n;
      if (k > front) continue;
      const fresh = ease(k, k + 0.16, front),
        beat = Math.cos(c.u * 15 - i * 0.55) * (i % 2 ? -1 : 1);
      const p = V()
        .copy(mid)
        .addScaledVector(way, long * k);
      p.y += Math.sin(k * Math.PI) * (c.ground ? 0.5 : 0.35);
      wavy(
        c,
        i,
        p,
        way,
        (0.15 + 0.85 * k) * z * (0.75 + 0.25 * fresh + 0.1 * beat),
        (0.008 + 0.01 * k) * z,
        gone * (0.45 + 0.55 * (0.5 + 0.5 * beat)),
        6,
        0.13 * beat,
        i * 0.13,
      );
    }
    for (let i = 0; i < 3; i++) {
      const k = ((c.u - 0.5) * 0.9 - i * 0.24) % 1.1;
      if (k > 0 && k < 1)
        wavy(
          c,
          14 + i,
          V(c.me.x, c.floor, c.me.z),
          SKY,
          0.3 + 2 * out3(k),
          0.022,
          gone * (1 - k),
          10,
          0.05 * Math.cos(c.u * 14),
        );
    }
    // The thing rings along, less and less, until it stands still in its true shape.
    const r = ease(0.86, 1.02, front);
    if (r > 0) {
      const live = c.held ? 0.5 : 1 - ease(this.hit - 0.25, this.hit, t);
      for (let i = 0; i < 3; i++)
        outline(c, 18 + i, 0.02 * z, r * gone * (i ? 0.55 : 1), (p, s) => {
          const d = V().subVectors(p, c.to).normalize();
          p.addScaledVector(
            d,
            Math.sin(s * Math.PI * 18 + i * 2.1) * Math.sin(c.u * 42 + i * 2.1) * 0.13 * z * (0.12 + live),
          );
        });
    }
    c.lamp.copy(mid);
    c.bright = 0.6 * gone;
  }
}
