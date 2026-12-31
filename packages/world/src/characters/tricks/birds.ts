import { BufferGeometry, Color, ConeGeometry, Euler, Float32BufferAttribute, Quaternion } from "three";
import { type Bend, type Cast, clamp, ease, in2, mix, Trick, V } from "./cast";
import { big, outline } from "./shared";

/** Birds of folded light come out of the hands, circle once, and sit down all around the thing. */
export class Birds extends Trick {
  hit = 2.05;
  end = 2.85;
  n = 11;
  pose(b: Bend, c: Cast) {
    const t = c.t,
      g = ease(0, 0.22, t) * (1 - ease(0.36, 0.5, t)),
      o = ease(0.4, 0.62, t) * (1 - ease(this.hit - 0.1, this.hit + 0.35, t));
    b("Spine", 12 * g - 9 * o, 0, 0);
    b("Spine2", 5 * g - 6 * o, 0, 0);
    b("Head", 16 * g - 16 * o, 0, 0);
    b("LeftUpLeg", -14 * g, 0, 3);
    b("LeftLeg", 24 * g, 0, 0);
    b("RightUpLeg", -14 * g, 0, -3);
    b("RightLeg", 24 * g, 0, 0);
  }
  hold(c: Cast) {
    const t = c.t,
      on = ease(0, 0.18, t) * (1 - ease(this.hit, this.hit + 0.45, t)),
      o = ease(0.4, 0.62, t),
      w8 = Math.sin(c.u * 3) * 0.02;
    for (const [s, w] of [
      ["Right", 1],
      ["Left", -1],
    ] as const)
      c.arm(
        s,
        w * mix(0.07, 0.5, o),
        mix(1.02, 1.62, o) + w8,
        mix(0.32, 0.3, o),
        [mix(-w * 0.3, w * 0.7, o), mix(0.3, 0.7, o), mix(1, 0.35, o)],
        [mix(-w * 0.5, 0, o), 1, 0],
        on,
        mix(34, 8, o),
        8 * o,
      );
  }
  static wing() {
    const g = new BufferGeometry();
    const [a, b, c, d] = [
      [0, 0.02, 0.42],
      [1, 0, -0.12],
      [0, 0.02, -0.34],
      [0.42, 0.1, 0.02],
    ] as const;
    const f = [a, b, d, b, c, d, a, d, c, a, c, b].flat();
    g.setAttribute("position", new Float32BufferAttribute(f, 3));
    g.setAttribute("uv", new Float32BufferAttribute(new Array<number>((f.length / 3) * 2).fill(0.5), 2));
    g.computeVertexNormals();
    return g;
  }
  static trunk() {
    const g = new ConeGeometry(0.1, 1.15, 4, 1)
      .rotateX(Math.PI / 2)
      .scale(1, 1.1, 1)
      .toNonIndexed();
    g.computeVertexNormals();
    return g;
  }
  draw(c: Cast) {
    const { t } = c,
      z = big(c, 1.6),
      wings = c.kit.solids("wing", Birds.wing, this.n * 2, { line: 0.013 }),
      trunk = c.kit.solids("trunk", Birds.trunk, this.n, { line: 0.013 }),
      mid = c.at(0, 1.12, 0.36);
    c.once("a", 0.36, () => {
      for (let i = 0; i < 12; i++) c.puff(900 + 40 * i, 0.07, 0.16, { at: i * 0.085, q: 1.4 });
    });
    c.once("b", 0.55, () => {
      for (let i = 0; i < 7; i++)
        c.tone(1500 + 420 * ((i * 0.618) % 1), 0.11, 0.045, {
          at: 0.13 * i,
          to: 2300 + 300 * (i % 3),
          type: "sine",
        });
    });
    if (t < 0.46) {
      const k = ease(0.05, 0.4, t);
      c.kit.air.ball(0, mid, 0.1 + 0.32 * k, k);
      c.lamp.copy(mid);
      c.bright = k;
    }
    const f0 = Math.atan2(c.fwd.x, c.fwd.z),
      white = new Color("#ffffff");
    for (let i = 0; i < this.n; i++) {
      const born = 0.4 + i * 0.032,
        all = this.hit - born,
        k = c.held && t >= this.hit ? 1 : (t - born) / all;
      if (k <= 0) continue;
      const leave = clamp((t - this.hit - 0.32 - i * 0.012) / 0.3);
      const seat = c.around((i + 0.5) / this.n),
        side = i % 2 ? 1 : -1,
        r1 = (i * 0.618) % 1;
      const pos = (q: number, o = V()) => {
        const turnK = ease(0, 0.5, q),
          a = f0 + side * (0.5 + turnK * (Math.PI * 1.25 + r1)),
          r = (0.25 + 0.95 * Math.sin(Math.min(1, q * 1.8) * Math.PI * 0.5)) * c.tall,
          circ = V(
            c.me.x + Math.sin(a) * r,
            mid.y + 0.4 + (1.15 + 0.6 * r1) * ease(0, 0.6, q),
            c.me.z + Math.cos(a) * r,
          );
        circ.lerp(mid, 1 - ease(0, 0.12, q));
        const go = ease(0.42, 1, q),
          sw = V().copy(seat);
        sw.y += Math.sin(go * Math.PI) * (0.6 + 0.8 * r1);
        sw.addScaledVector(c.right, side * Math.sin(go * Math.PI) * 0.7 * r1);
        return o.lerpVectors(circ, sw, go);
      };
      const p = pos(k),
        q = pos(Math.min(1, k + 0.02)),
        d = q.sub(p);
      if (k >= 0.97) d.lerpVectors(V().subVectors(p, c.to), c.n, 0.4);
      d.normalize();
      if (d.lengthSq() < 0.1) d.set(0, 0, 1);
      p.addScaledVector(c.n, 0.06 * k);
      if (c.held && k >= 1) p.addScaledVector(c.n, 0.1 * Math.abs(Math.sin(c.u * 7 + i)));
      const yaw = Math.atan2(d.x, d.z),
        pitch = -Math.asin(clamp(d.y, -1, 1)),
        base = new Quaternion().setFromEuler(
          new Euler(pitch, yaw, k < 0.95 ? side * 0.5 * Math.sin(k * Math.PI) : 0, "YXZ"),
        ),
        sit = ease(0.94, 1, k),
        flap = mix(
          Math.sin(c.u * 19 + i * 1.7) * 0.85 + 0.15,
          0.75 + (c.held ? 0.4 * Math.sin(c.u * 15 + i) : 0),
          sit,
        ),
        s = 0.45 * z * ease(0, 0.14, k) * (1 - in2(leave));
      trunk.put(i, p, base, s, white, 0.35);
      for (const w of [0, 1]) {
        const wq = new Quaternion().setFromAxisAngle(V(0, 0, 1), w ? -flap : flap);
        if (w) wq.multiply(new Quaternion());
        const size = V(w ? -s : s, s, s);
        wings.put(i * 2 + w, p, new Quaternion().multiplyQuaternions(base, wq), size, white, i % 3 ? 0 : 0.6);
      }
      if (i === 0) {
        c.lamp.copy(p);
        c.bright = 0.7 * (1 - leave);
      }
    }
    const x = (t - this.hit) / 0.5;
    if (x > 0 && x < 1) outline(c, 0, 0.04 * z, 1 - x);
  }
}
