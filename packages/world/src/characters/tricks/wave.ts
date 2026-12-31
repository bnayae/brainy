import { CatmullRomCurve3, IcosahedronGeometry } from "three";
import { type Bend, type Cast, clamp, ease, mix, out3, pop, Trick, V } from "./cast";
import { big, empty, SKY, turn, wavy } from "./shared";

/** She turns around in a puddle of light, and it rises as a wave that rolls to the thing and breaks on it. */
export class Wave extends Trick {
  hit = 1.7;
  end = 2.75;
  #way: CatmullRomCurve3 | null = null;
  #spin(c: Cast) {
    return ease(0.3, 0.95, c.t);
  }
  pose(b: Bend, c: Cast) {
    const t = c.t,
      dip = ease(0, 0.28, t) * (1 - ease(0.34, 0.5, t)),
      s = ease(0.32, 0.45, t) * (1 - ease(0.88, 1.08, t)),
      e = ease(0.9, 1.05, t) * (1 - ease(this.hit, this.hit + 0.4, t));
    b("Hips", 0, -360 * this.#spin(c) + 26 * dip, 0);
    b("Spine", 14 * dip - 6 * s + 4 * e, 24 * dip, 0);
    b("LeftUpLeg", -40 * dip - 10 * s, 0, 4);
    b("LeftLeg", 62 * dip + 18 * s, 0, 0);
    b("LeftFoot", -20 * dip - 8 * s, 0, 0);
    b("RightUpLeg", -30 * dip - 34 * s - 20 * e, 0, -14 * dip - 46 * s);
    b("RightLeg", 60 * dip + 10 * s + 26 * e, 0, 0);
    b("RightFoot", 26 * s, 0, 0);
    b("LeftArm", -20 * dip, 0, 62 * s + 20 * dip);
    b("RightArm", -70 * e, 0, -66 * s - 20 * dip - 10 * e);
    b("LeftForeArm", -14 * s, 0, 0);
    b("RightForeArm", -10 * s, 0, 0);
  }
  hold(c: Cast) {
    const e = ease(0.95, 1.1, c.t) * (1 - ease(this.hit + 0.05, this.hit + 0.4, c.t));
    c.arm("Right", 0.28, 1.35, 0.5, [0.1, 0.5, 1], [-0.4, -0.7, 0.6], e, 6, 7);
  }
  #path(c: Cast) {
    const a = c.spot(0.4, 0.15),
      b = c.to.clone();
    if (c.n.y > 0.5)
      return new CatmullRomCurve3([
        a,
        V()
          .lerpVectors(a, b, 0.5)
          .setY(mix(a.y, b.y, 0.5) + 0.02),
        b.clone().setY(b.y + 0.02),
      ]);
    const foot = b.clone().addScaledVector(c.n, 1.5).setY(c.floor),
      low = Math.max(0.2, (b.y - c.floor) * 0.3);
    return new CatmullRomCurve3(
      [
        a,
        V().lerpVectors(a, foot, 0.6),
        foot,
        b
          .clone()
          .addScaledVector(c.n, 0.75)
          .setY(c.floor + low + 0.4),
        b.clone().addScaledVector(c.n, 0.35),
      ],
      false,
      "centripetal",
    );
  }
  draw(c: Cast) {
    const { kit, t } = c,
      z = big(c, 1.6),
      { air } = kit;
    c.once("dip", 0.02, () => {
      c.puff(500, 0.35, 0.12, { to: 900 });
      for (const [i, f] of [420, 560, 500].entries())
        c.tone(f, 0.1, 0.09, { at: 0.05 + i * 0.07, to: f * 1.5, type: "sine" });
    });
    c.once("spin", 0.36, () => c.puff(500, 0.75, 0.22, { to: 1800, up: 0.3 }));
    c.once("roll", 0.85, () => {
      c.puff(260, 1.05, 0.4, { to: 700, up: 0.5, q: 0.6 });
      c.tone(70, 1, 0.2, { up: 0.4, to: 110, type: "sine" });
    });
    c.once("break", this.hit, () => {
      c.puff(1500, 0.7, 0.3, { to: 500, q: 0.5 });
      for (let i = 0; i < 7; i++)
        c.tone(700 + Math.random() * 900, 0.09, 0.05, { at: 0.08 + i * 0.07, to: 1900, type: "sine" });
    });
    const open = pop((t - 0.02) / 0.35) * (1 - ease(this.hit + 0.35, this.end - 0.1, t));
    const disc = kit.water(1, 41, 5);
    disc.set("time", c.u);
    disc.set("round", 1);
    disc.set("foam", 0.07);
    if (open > 0.02)
      disc.lay((u, v, o) => {
        const a = u * Math.PI * 2,
          r = v * open * 0.95 * (1 + 0.05 * Math.sin(a * 5 + c.u * 6) + 0.03 * Math.sin(a * 3 - c.u * 4));
        o.set(
          c.me.x + Math.cos(a) * r,
          c.floor + 0.015 + 0.03 * Math.sin(v * 9 - c.u * 11) * v,
          c.me.z + Math.sin(a) * r,
        );
      });
    const s = this.#spin(c);
    if (s > 0.02 && t < 1.25)
      for (let i = 0; i < 4; i++) {
        // what her leg throws up around her
        const a0 = Math.atan2(c.fwd.x, c.fwd.z) - s * Math.PI * 2 + i * 0.18,
          p = empty(30).map((v, j) => {
            const k = j / 29,
              a = a0 + k * 2.6,
              r = 0.75 + 0.22 * i * k + 0.25 * k;
            return v.set(
              c.me.x + Math.sin(a) * r,
              c.floor + 0.12 + (0.25 + 0.24 * i) * (1 - k) * ease(0, 0.4, s),
              c.me.z + Math.cos(a) * r,
            );
          });
        air.line(i, p, 0.026 - 0.004 * i, (1 - ease(0.95, 1.25, t)) * ease(0.02, 0.2, s), (k) => 1 - k);
      }
    const balls = kit.solids("drop", () => new IcosahedronGeometry(1, 2), 44, { line: 0.012 });
    if (s > 0.1)
      for (let i = 0; i < 16; i++) {
        const born = 0.42 + i * 0.035,
          k = (t - born) / 0.6;
        if (k <= 0 || k >= 1) continue;
        const a = Math.atan2(c.fwd.x, c.fwd.z) - ease(0.3, 0.95, born) * 6.28 + 0.4;
        balls.put(
          i,
          V(
            c.me.x + Math.sin(a) * (0.8 + 1.1 * k),
            c.floor + 0.2 + 2.6 * k - 2.9 * k * k,
            c.me.z + Math.cos(a) * (0.8 + 1.1 * k),
          ),
          turn(0, 0, 0),
          0.055 * (1 - 0.5 * k) * z,
        );
      }
    if (t < 0.78) {
      c.lamp.copy(c.me).setY(c.floor + 0.3);
      c.bright = 0.7 * open;
      return;
    }
    if (!this.#way || c.ground) this.#way = this.#path(c);
    const way = this.#way,
      grow = ease(0.78, 1.15, t),
      run = clamp((t - 0.82) / (this.hit - 0.82)),
      h = 0.05 + 0.95 * run ** 1.35,
      after = clamp((t - this.hit) / 0.55);
    const long =
        (c.held && t >= this.hit ? mix(0.5, 0.95, ease(0, 0.5, c.u - 1.2)) : 0.5) * grow * (1 - after),
      sheet = kit.water(0, 23, 44);
    sheet.set("time", c.u);
    sheet.set("foam", 0.36);
    sheet.set("much", 1 - ease(0.6, 1, after));
    const tall =
        (c.ground ? 1.05 : 1.45) * z * Math.sin(Math.min(1, 0.25 + grow) * Math.PI * 0.5) * (1 - 0.8 * after),
      side = V(),
      up = V(),
      p = V(),
      w = V();
    if (long > 0.02)
      sheet.lay((u, v, o) => {
        const k = clamp(h - long * (1 - v), 0.001, 0.999);
        way.getPointAt(k, p);
        way.getTangentAt(k, w);
        side.crossVectors(w, c.n.y > 0.5 || w.y < 0.7 ? SKY : V().copy(c.n)).normalize();
        up.crossVectors(side, w).normalize();
        const x = u * 2 - 1,
          wide = (0.3 + 0.95 * v ** 0.8) * z * (c.ground ? 0.85 : 1),
          prof = Math.max(0, 1 - Math.abs(x) ** 4.5),
          lip = 0.72,
          rise = tall * prof * Math.min(1, v / lip) ** 2.1,
          cu = Math.max(0, (v - lip) / (1 - lip)) * 3.7 * (0.55 + 0.45 * prof),
          r = 0.27 * tall * (0.35 + 0.65 * prof);
        o.copy(p)
          .addScaledVector(side, x * wide * (1 + 0.05 * Math.sin(v * 9 + c.u * 7)))
          .addScaledVector(up, 0.03 + rise - r * (1 - Math.cos(cu)) + 0.03 * Math.sin(u * 14 + c.u * 9))
          .addScaledVector(w, r * Math.sin(cu));
      });
    way.getPointAt(Math.min(1, h), p);
    c.lamp.copy(p);
    c.bright = 1 - after;
    if (!after && Math.random() < 0.8)
      air.sparks(p.add(V(0, tall * 0.8, 0)), 2, {
        along: V(0, 1, 0),
        cone: 0.8,
        speed: [1, 4],
        life: [0.2, 0.5],
        wide: 0.012,
        fall: 8,
      });
    // It breaks: drops all around and a crown of water.
    const x = c.held && t >= this.hit ? (c.u * 1.3) % 1 : (t - this.hit) / 0.85;
    if (t >= this.hit && x < 1) {
      const s2 = V().crossVectors(c.n, SKY);
      if (s2.lengthSq() < 0.1) s2.set(1, 0, 0);
      s2.normalize();
      const t2 = V().crossVectors(s2, c.n);
      for (let i = 0; i < 28; i++) {
        const a = i * 2.399,
          v = 1.1 + 1.6 * ((i * 0.618) % 1),
          q = V()
            .copy(c.to)
            .addScaledVector(s2, Math.cos(a) * v * x * z * 0.9)
            .addScaledVector(t2, Math.sin(a) * v * x * z * 0.9)
            .addScaledVector(c.n, (1.6 * x + 0.2) * (0.5 + ((i * 0.37) % 1)));
        q.y -= 2.6 * x * x;
        balls.put(16 + i, q, turn(0, 0, 0), (0.05 + 0.05 * ((i * 0.77) % 1)) * z * (1 - x));
      }
      for (let i = 0; i < 2; i++)
        wavy(
          c,
          6 + i,
          V().copy(c.to).addScaledVector(c.n, 0.06),
          c.n,
          (0.4 + 1.3 * out3(x)) * (1 - i * 0.3) * z,
          0.035 * z,
          1 - x,
          9,
          0.07,
        );
    }
  }
}
