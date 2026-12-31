import type { Vector3 } from "three";
import { type Bend, type Cast, clamp, ease, mix, nth, out3, Trick, V } from "./cast";
import { big, empty, outline } from "./shared";

/** Threads of light from her fingers hold the thing, pull its light towards her, and let it go home, shining. */
export class Pull extends Trick {
  hit = 1.8;
  end = 2.35;
  #pull(t: number) {
    return ease(0.72, 1.28, t) * (1 - clamp((t - 1.46) / (this.hit - 1.46)) ** 2.2);
  }
  pose(b: Bend, c: Cast) {
    const t = c.t,
      r = ease(0, 0.25, t) * (1 - ease(0.66, 0.8, t)),
      p = ease(0.72, 0.95, t) * (1 - ease(1.42, 1.55, t)),
      g = ease(1.44, 1.58, t) * (1 - ease(this.hit + 0.05, this.end, t));
    b("Hips", 0, 0, 0);
    b("Spine", 8 * r - 17 * p + 7 * g, 16 * r - 22 * p + 12 * g, 0);
    b("Spine2", 3 * r - 6 * p, 6 * r - 10 * p, 0);
    b("LeftUpLeg", -14 * r - 40 * p - 18 * g, 0, 6);
    b("LeftLeg", 18 * r + 20 * p + 20 * g, 0, 0);
    b("LeftFoot", 14 * p, 0, 0);
    b("RightUpLeg", 10 * r - 16 * p + 10 * g, 0, -6);
    b("RightLeg", 6 * r + 40 * p + 6 * g, 0, 0);
    b("RightFoot", -10 * r - 18 * p - 8 * g, 0, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      on = ease(0, 0.2, t) * (1 - ease(this.hit + 0.05, this.end, t)),
      p = ease(0.72, 1.1, t) * (1 - ease(1.42, 1.54, t)),
      l = ease(0.7, 0.85, t) * (1 - ease(1.42, 1.55, t));
    c.arm(
      "Right",
      mix(0.2, 0.3, p),
      1.3 - 0.1 * p,
      mix(0.62, 0.16, p),
      [0, 0.25, 1],
      [-0.5, -0.8, 0],
      on,
      mix(14, 40, p),
      9,
    );
    c.arm("Left", -0.02, 1.2, mix(0.5, 0.3, p), [0.4, 0.2, 1], [0.5, -0.7, 0], l, 46);
  }
  draw(c: Cast) {
    const { air } = c.kit,
      t = c.t,
      z = big(c, 1.6),
      F = ["Thumb", "Index", "Middle", "Ring", "Pinky"];
    c.once("a", 0.2, () => {
      for (let i = 0; i < 5; i++) {
        c.tone(392 * 1.189 ** i, 0.5, 0.07, { at: i * 0.05, to: 392 * 1.189 ** i * 1.02 });
      }
    });
    c.once("b", 0.72, () => {
      c.tone(130, 0.75, 0.16, { to: 392, type: "sawtooth", up: 0.3 });
      c.puff(300, 0.6, 0.1, { to: 900 });
    });
    c.once("c", 1.46, () => {
      c.tone(520, 0.35, 0.16, { to: 160 });
      c.puff(1200, 0.3, 0.2, { to: 400 });
    });
    const pull = c.held && t >= this.hit ? 0.1 + 0.1 * Math.sin(c.u * 9) : this.#pull(t),
      hand = c.palm("Right"),
      way = V().subVectors(hand, c.to),
      slide = V()
        .copy(way)
        .multiplyScalar(0.6 * pull),
      small = 1 - 0.55 * pull;
    const shift = (p: Vector3) => p.sub(c.to).multiplyScalar(small).add(c.to).add(slide),
      gone = 1 - ease(this.hit, this.end - 0.15, t);
    F.forEach((f, i) => {
      const k = clamp((t - 0.2 - i * 0.035) / 0.38);
      if (k <= 0 || t > this.end - 0.1) return;
      const a = c.joint(`RightHand${f}3`),
        b = shift(c.around(i / 5 + 0.02)),
        taut = ease(0.68, 0.8, t) * (1 - ease(1.44, 1.5, t)),
        e = out3(k);
      const p = empty(28).map((v, j) => {
        const s = (j / 27) * e;
        v.lerpVectors(a, b, s);
        const w = Math.sin(s * Math.PI);
        v.y +=
          w *
          (mix(0.5 - i * 0.16, 0.03, Math.max(taut, k < 1 ? 0 : 0.5)) +
            0.05 * Math.sin(s * 22 - c.u * 30) * (1 - taut));
        v.x += w * (i - 2) * 0.1 * (1 - taut);
        return v;
      });
      c.kit.cord(i, p, (0.012 + 0.008 * taut) * z, gone * (t > 1.5 && !c.held ? 0.55 : 1));
      if (k < 1) air.ball(1 + i, nth(p, 27), 0.13 * z, 1);
    });
    const got = ease(0.55, 0.72, t);
    if (got > 0) {
      outline(c, 6, 0.045 * z, got * gone, shift);
      outline(c, 7, 0.016 * z, got * gone * 0.7, (p) => {
        shift(p).lerp(V().copy(c.to).add(slide), 0.22 + 0.05 * Math.sin(c.u * 10));
      });
      const m = V().copy(c.to).add(slide);
      air.ball(0, m, (0.25 + 0.5 * pull) * z, got * gone * (0.35 + 0.65 * pull));
      c.lamp.copy(m);
      c.bright = got * gone;
      if (pull > 0.2 && Math.random() < 0.7)
        air.sparks(m, 1, { cone: 1, speed: [0.5, 2.5], life: [0.2, 0.45], wide: 0.008 });
    }
    // Where it came from stays marked, thin, so one sees that it is only its light that moves.
    if (t > 0.7 && t < this.hit) outline(c, 8, 0.008 * z, 0.35);
  }
}
