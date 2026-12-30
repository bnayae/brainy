import * as T from "three";

const _X = new T.Vector3(1, 0, 0),
  _Y = new T.Vector3(0, 1, 0),
  _Z = new T.Vector3(0, 0, 1),
  D = Math.PI / 180;
const cl = (v, a, b) => Math.min(b, Math.max(a, v)),
  mix = (a, b, t) => a + (b - a) * t,
  ss = (a, b, x) => {
    const t = cl((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  };
/** a closed curve through [phase, value] points */
function loop(pts) {
  const n = pts.length;
  return (p) => {
    p -= Math.floor(p);
    let i = n - 1;
    for (let k = 0; k < n; k++) if (p >= pts[k][0]) i = k;
    const a = pts[(i - 1 + n) % n],
      b = pts[i],
      c = pts[(i + 1) % n],
      d = pts[(i + 2) % n];
    let w = c[0] - b[0];
    if (w <= 0) w += 1;
    let t = p - b[0];
    if (t < 0) t += 1;
    t /= w;
    const m1 = (c[1] - a[1]) * 0.5,
      m2 = (d[1] - b[1]) * 0.5,
      t2 = t * t,
      t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2;
  };
}
// joint angles through one stride. 0 is when the foot lands
const run = {
  hip: loop([
    [0, 34],
    [0.12, 22],
    [0.24, 2],
    [0.36, -20],
    [0.46, -14],
    [0.6, 24],
    [0.74, 54],
    [0.88, 46],
  ]),
  knee: loop([
    [0, 14],
    [0.12, 38],
    [0.24, 30],
    [0.36, 16],
    [0.48, 62],
    [0.62, 112],
    [0.76, 80],
    [0.9, 22],
  ]),
  foot: loop([
    [0, 4],
    [0.12, 18],
    [0.24, 14],
    [0.36, -30],
    [0.48, -22],
    [0.66, 2],
    [0.86, 6],
  ]),
};
const walk = {
  hip: loop([
    [0, 26],
    [0.15, 18],
    [0.35, 0],
    [0.55, -12],
    [0.65, -4],
    [0.8, 22],
    [0.92, 29],
  ]),
  knee: loop([
    [0, 4],
    [0.14, 16],
    [0.35, 6],
    [0.52, 14],
    [0.68, 58],
    [0.82, 34],
    [0.94, 4],
  ]),
  foot: loop([
    [0, 2],
    [0.1, -6],
    [0.35, 8],
    [0.52, 2],
    [0.62, -18],
    [0.78, 2],
    [0.92, 4],
  ]),
};
export class Alive {
  constructor(b) {
    this.b = b;
    this.B = b.by;
    this.phase = 0;
    this.speed = 0;
    this.accel = 0;
    this.time = 0;
    this.turnRate = 0;
    this.blink = 0;
    this.nextBlink = 1.5;
    this.gaze = new T.Vector2();
    this.gazeTo = new T.Vector2();
    this.nextGaze = 1;
    this.headYaw = 0;
    this.headPitch = 0;
    this.face = { smile: 0.15, open: 0, wide: 0, focus: 0 };
    this.hy = 0;
    this.hv = 0;
    this.rest = b.by.Hips.userData.at.y;
    this.reach = 0;
    this.target = null;
    this.steps = [0, 0];
    this.lookYaw = 0;
    this.chains = ["hairF", "hairL", "hairR", "hairBL", "hairBR"]
      .filter((n) => this.B[n])
      .map((n) => {
        const a = this.B[n],
          c = this.B[`${n}2`];
        const at = a.userData.at;
        const tip = c ? c.userData.at.clone() : at.clone().add(new T.Vector3(0, -0.05, 0.0));
        const len = tip.distanceTo(at);
        return {
          a,
          c,
          dir: tip.clone().sub(at).normalize(),
          len,
          p: null,
          v: new T.Vector3(),
          q: null,
          w: new T.Vector3(),
        };
      });
    // fingers: which way they close
    this.fingers = {};
    for (const s of ["Left", "Right"]) {
      const h = this.B[`${s}Hand`].userData.at,
        i = this.B[`${s}HandIndex1`].userData.at,
        p = this.B[`${s}HandPinky1`].userData.at,
        m = this.B[`${s}HandMiddle1`].userData.at;
      const n = i.clone().sub(h).cross(p.clone().sub(h)).normalize();
      if (s === "Left") n.negate();
      const along = m.clone().sub(h).normalize();
      const ax = along.clone().cross(n).normalize();
      this.fingers[s] = { ax, along, n };
    }
  }
  r(n, x, y, z) {
    const o = this.B[n];
    o.rotation.set(x * D, y * D, z * D, "YXZ");
  }
  update(dt, speed, turnRate = 0, extra = {}) {
    dt = Math.min(dt, 0.05);
    this.time += dt;
    const t = this.time;
    const ac = (speed - this.speed) / Math.max(dt, 1e-3);
    this.speed = speed;
    this.accel += (cl(ac, -14, 14) - this.accel) * (1 - Math.exp(-dt * 7));
    this.turnRate += (turnRate - this.turnRate) * (1 - Math.exp(-dt * 8));
    const go = ss(0.05, 1.0, speed),
      r = ss(1.6, 3.4, speed),
      fast = ss(3.4, 6.5, speed);
    const stride = mix(1.25, mix(2.25, 3.3, fast), r);
    const f0 = Math.floor(this.phase * 2);
    this.phase += (dt * speed) / stride;
    const f1 = Math.floor(this.phase * 2);
    if (f1 !== f0 && go > 0.3) this.onStep?.(f1 % 2);
    const p = this.phase,
      B = this.B,
      am = mix(0.94, 1.08, fast);
    const leg = (_s, ph) => {
      const h = mix(walk.hip(ph), run.hip(ph) * am, r) * go,
        k = mix(walk.knee(ph), run.knee(ph) * am, r) * go,
        f = mix(walk.foot(ph), run.foot(ph), r) * go;
      return { h, k, f };
    };
    const L = leg(1, p),
      R = leg(-1, p + 0.5);
    const idle = 1 - go;
    // standing: the weight goes from one leg to the other
    const sway = Math.sin(t * 0.55) * idle,
      br = Math.sin(t * 1.9);
    const brake = cl(-this.accel * 2.2, 0, 20) * go,
      push = cl(this.accel * 1.9, 0, 18);
    const lean = mix(2, mix(7, 13, fast), r) * go + push - brake,
      roll = cl(-this.turnRate * 4.5 * go, -16, 16);
    const c = Math.cos(p * 2 * Math.PI),
      s = Math.sin(p * 2 * Math.PI);
    const pel = mix(5, 9, r) * go;
    this.r("Hips", lean * 0.55 + 2 * go, -c * pel * -1 + sway * 3, roll * 0.8 + s * -3 * go + sway * 2.2);
    this.r(
      "LeftUpLeg",
      -L.h - lean * 0.3 + -2 * idle + (sway > 0 ? -3 * sway : 0),
      4 * idle,
      -2.2 * go - sway * 2.2 - roll * 0.5,
    );
    this.r(
      "RightUpLeg",
      -R.h - lean * 0.3 - 2 * idle + (sway < 0 ? 3 * sway : 0),
      -4 * idle,
      2.2 * go - sway * 2.2 - roll * 0.5,
    );
    this.r("LeftLeg", L.k + idle * (4 + Math.max(0, sway) * 7), 0, 0);
    this.r("RightLeg", R.k + idle * (4 + Math.max(0, -sway) * 7), 0, 0);
    this.r("LeftFoot", -L.f - idle * (2 + Math.max(0, sway) * 4), 0, 0);
    this.r("RightFoot", -R.f - idle * (2 + Math.max(0, -sway) * 4), 0, 0);
    const toe = (ph) => {
      const x = ph - Math.floor(ph);
      return -26 * ss(0.18, 0.34, x) * (1 - ss(0.36, 0.46, x)) * go;
    };
    this.r("LeftToeBase", toe(p), 0, 0);
    this.r("RightToeBase", toe(p + 0.5), 0, 0);
    const tw = c * mix(5, 11, r) * go;
    this.r("Spine", lean * 0.18 + br * 0.5, -tw * 0.7, -roll * 0.2 - sway * 1.5);
    this.r("Spine1", lean * 0.15 + br * 0.7, -tw * 0.8, -roll * 0.15 - sway);
    this.r("Spine2", lean * 0.1 + br * 0.9 - 2 * idle, -tw * 0.7, -roll * 0.1 + s * 1.5 * go);
    // arms swing against the legs, bent when running
    const sw = mix(20, 38, r) * go,
      aL = -c * sw + mix(0, 8, r) * go,
      aR = c * sw + mix(0, 8, r) * go,
      el = mix(12, mix(20, 84, r), go),
      out = mix(0, 6, r);
    this.r("LeftShoulder", 0, aL * 0.12, br * 0.8);
    this.r("RightShoulder", 0, -aR * 0.12, -br * 0.8);
    this.r("LeftArm", aL + 2 * br * idle - r * go * 4, 8 * r * go, -13 * idle - 10 * go + out * go + sway);
    this.r("RightArm", aR + 2 * br * idle - r * go * 4, -8 * r * go, 13 * idle + 10 * go - out * go + sway);
    this.r("LeftForeArm", -(el - 14 + -aL * 0.32 * r * go) + 14 * idle * 0.6, mix(0, 24, r) * go, 0);
    this.r("RightForeArm", -(el - 14 + -aR * 0.32 * r * go) + 14 * idle * 0.6, mix(0, -24, r) * go, 0);
    this.r("LeftHand", -6 * r * go, 0, 0);
    this.r("RightHand", -6 * r * go, 0, 0);
    // eyes and head
    this.nextBlink -= dt;
    if (this.nextBlink < 0) {
      this.blink = 1;
      this.nextBlink = Math.random() < 0.15 ? 0.22 : 1.8 + Math.random() * 3.2;
    }
    this.blink = Math.max(0, this.blink - dt * 7.5);
    const bl = Math.sin(Math.min(1, this.blink) * Math.PI) ** 0.7;
    this.nextGaze -= dt;
    if (this.nextGaze < 0) {
      this.nextGaze = 0.7 + Math.random() * 2.4;
      const w = extra.look ? 0.12 : 1;
      this.gazeTo.set((Math.random() * 2 - 1) * 0.8 * w, (Math.random() * 2 - 1) * 0.35 * w);
    }
    this.gaze.lerp(this.gazeTo, 1 - Math.exp(-dt * 22));
    let hy = 0,
      hp = 0;
    if (extra.look) {
      hy = extra.look.x;
      hp = extra.look.y;
    }
    hy += this.gaze.x * 9 * idle + cl(this.turnRate * 12, -28, 28) * go;
    this.headYaw += (hy - this.headYaw) * (1 - Math.exp(-dt * 5));
    this.headPitch += (hp - this.headPitch) * (1 - Math.exp(-dt * 5));
    const tot = lean * (0.55 + 0.18 + 0.15 + 0.1) + 2 * go;
    this.r("Neck", -tot * 0.4 + this.headPitch * 0.4 - br * 0.5, this.headYaw * 0.4 + tw * 0.6, -roll * 0.35);
    this.r(
      "Head",
      -tot * 0.45 + this.headPitch * 0.6 - br * 0.6 + Math.cos(p * 4 * Math.PI) * 1.2 * r * go,
      this.headYaw * 0.6 + tw * 0.6,
      -roll * 0.3 + sway * 1.6 + (extra.tilt || 0),
    );
    const lx = (extra.look ? (extra.look.x - this.headYaw) * 0.0035 : 0) + this.gaze.x * 0.045,
      ly = this.gaze.y * 0.045 + (extra.look ? (extra.look.y - this.headPitch) * -0.003 : 0);
    this.eye = { x: cl(lx, -0.09, 0.09), y: cl(ly, -0.06, 0.06) };
    const F = this.face,
      want = {
        smile: 0.2 + (extra.smile || 0) * 1.15,
        open: (extra.open || 0) + 0.1 * fast * (0.5 + 0.5 * s),
        wide: extra.wide || 0,
        focus: (extra.focus || 0) + 0.25 * fast,
      };
    for (const k in F) {
      F[k] += (want[k] - F[k]) * (1 - Math.exp(-dt * 9));
      this.b.morph(k, F[k]);
    }
    this.b.morph("blinkL", cl(Math.max(bl, 0.13) + (extra.squint || 0), 0, 1));
    this.b.morph("blinkR", cl(Math.max(bl, 0.13) + (extra.squint || 0), 0, 1));
    // fingers
    for (const sd of ["Left", "Right"]) {
      const q = this.fingers[sd];
      const wv = sd === "Right" && this.wave ? this.reach : 0,
        point = sd === "Right" && !this.wave ? this.reach : 0;
      for (const f of ["Index", "Middle", "Ring", "Pinky"])
        for (let i = 1; i < 4; i++) {
          const rel = mix(
            mix(12, 18, r * go) + { Index: 0, Middle: 3, Ring: 6, Pinky: 8 }[f],
            mix(18, 42, r),
            go,
          );
          let a = f === "Index" ? mix(rel, 2, point) : mix(rel, 62, point);
          if (wv) a = mix(a, 4, wv);
          B[`${sd}Hand${f}${i}`].quaternion.setFromAxisAngle(q.ax, a * D);
        }
      for (let i = 1; i < 4; i++)
        B[`${sd}HandThumb${i}`].quaternion.setFromAxisAngle(
          q.along,
          (sd === "Left" ? 1 : -1) * mix(6, 14, Math.max(point, r * go)) * D,
        );
    }
    // the lowest shoe stands on the ground; between steps of a run both are in the air
    const root = this.b.root;
    B.Hips.position.set(0, this.rest, 0);
    if (!this.soles) this.sole();
    root.updateMatrixWorld(true);
    const inv = root.getWorldPosition(new T.Vector3()).y;
    let low = 9;
    for (const q of this.soles) low = Math.min(low, q.o.localToWorld(q.v.clone()).y - inv);
    const fly = r * go * Math.max(0, -Math.cos((p * 2 - 0.12) * 2 * Math.PI)) * mix(0.045, 0.075, fast);
    const wantY = -low + fly;
    this.hy += (wantY - this.hy) * (this.started ? 1 - Math.exp(-dt * mix(14, 40, go)) : 1);
    this.started = 1;
    B.Hips.position.y = this.rest + this.hy;
    B.Hips.position.x = sway * 0.018 - s * 0.012 * go;
    if (this.reach > 0 && this.target) this.arm(this.target, this.reach);
    this.b.helpers?.();
    root.updateMatrixWorld(true);
    this.hair(dt);
    root.updateMatrixWorld(true);
  }
  sole() {
    this.soles = [];
    for (const s of ["Left", "Right"]) {
      const f = this.B[`${s}Foot`],
        t = this.B[`${s}ToeBase`];
      const a = f.userData.at,
        b = t.userData.at;
      this.soles.push(
        { o: f, v: new T.Vector3(0, -a.y, -0.055) },
        { o: f, v: new T.Vector3(0, -a.y, b.z - a.z) },
        { o: t, v: new T.Vector3(0, -b.y + 0.01, 0.085) },
      );
    }
  }
  aim(bone, from, to, k) {
    // turn a bone so that the direction `from` (as it was drawn) points to `to` in the world
    const pq = bone.parent.getWorldQuaternion(new T.Quaternion()).invert();
    const d = to.clone().applyQuaternion(pq).normalize();
    const q = new T.Quaternion().setFromUnitVectors(from.clone().normalize(), d);
    bone.quaternion.slerp(q, k);
    bone.updateMatrixWorld(true);
  }
  arm(target, k) {
    const B = this.B,
      a = B.RightArm,
      f = B.RightForeArm,
      h = B.RightHand,
      tip = B.RightHandIndex3;
    this.b.root.updateMatrixWorld(true);
    const at = (n) => n.userData.at,
      u = at(f).clone().sub(at(a)),
      l = at(h).clone().sub(at(f)),
      hd = at(tip).clone().sub(at(h)).multiplyScalar(1.25);
    const S = a.getWorldPosition(new T.Vector3()),
      sc = this.b.root.getWorldScale(new T.Vector3()).x;
    const dirT = target.clone().sub(S).normalize();
    const W = target.clone().sub(dirT.clone().multiplyScalar(hd.length() * sc));
    const A = u.length() * sc,
      L = l.length() * sc;
    const v = W.clone().sub(S);
    const dist = cl(v.length(), 0.12 * sc, (A + L) * 0.985);
    v.normalize();
    const ca = cl((A * A + dist * dist - L * L) / (2 * A * dist), -1, 1);
    const fwd = new T.Vector3(0, 0, 1).applyQuaternion(this.b.root.getWorldQuaternion(new T.Quaternion()));
    const right = new T.Vector3(-1, 0, 0).applyQuaternion(this.b.root.getWorldQuaternion(new T.Quaternion()));
    const pole = new T.Vector3(0, -1, 0).addScaledVector(right, 0.7).addScaledVector(fwd, -0.2);
    pole.addScaledVector(v, -pole.dot(v)).normalize();
    const E = S.clone()
      .addScaledVector(v, A * ca)
      .addScaledVector(pole, A * Math.sqrt(1 - ca * ca));
    const H = S.clone().addScaledVector(v, dist);
    this.aim(a, u, E.clone().sub(S), k);
    this.aim(f, l, H.clone().sub(f.getWorldPosition(new T.Vector3())), k);
    this.aim(h, hd, target.clone().sub(h.getWorldPosition(new T.Vector3())), k);
  }
  hair(dt) {
    const g = new T.Vector3(0, -7 + (this.lift || 0) * 30, 0);
    const _head = this.B.Head;
    for (const h of this.chains) {
      for (const [bone, key, vel, len, dir] of [
        [h.a, "p", "v", h.len, h.dir],
        h.c ? [h.c, "q", "w", h.len * 0.9, h.dir] : null,
      ].filter(Boolean)) {
        bone.quaternion.identity();
        bone.updateMatrixWorld(true);
        const o = bone.getWorldPosition(new T.Vector3());
        const rest = dir.clone().transformDirection(bone.matrixWorld).multiplyScalar(len).add(o);
        if (!h[key]) {
          h[key] = rest.clone();
          continue;
        }
        const v = h[vel];
        const n = Math.max(1, Math.ceil(dt / 0.012)),
          st = dt / n;
        for (let i = 0; i < n; i++) {
          const ac = rest
            .clone()
            .sub(h[key])
            .multiplyScalar(bone === h.a ? 170 : 95)
            .add(g.clone().multiplyScalar(0.25))
            .addScaledVector(v, -9);
          v.addScaledVector(ac, st);
          h[key].addScaledVector(v, st);
          const d = h[key].clone().sub(o).setLength(len);
          h[key].copy(o).add(d);
        }
        const want = h[key].clone().sub(o).normalize();
        const pq = bone.getWorldQuaternion(new T.Quaternion()).invert();
        const q = new T.Quaternion().setFromUnitVectors(dir, want.applyQuaternion(pq));
        const an = 2 * Math.acos(cl(Math.abs(q.w), 0, 1)),
          mx = bone === h.a ? 0.5 : 0.65;
        if (an > mx) q.slerp(new T.Quaternion(), 1 - mx / an);
        bone.quaternion.copy(q);
        bone.updateMatrixWorld(true);
      }
    }
  }
}
