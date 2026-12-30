// A small drawing kit: tapered ink lines, locks of hair, flat shadows, light along one edge.

import { writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage, Path2D } from "@napi-rs/canvas";

export { createCanvas, GlobalFonts, loadImage, Path2D };
export const S = 1; // scale of the drawing, set by sheet()
export function sheet(w, h, k = 1) {
  const c = createCanvas(w * k, h * k),
    g = c.getContext("2d");
  g.scale(k, k);
  g.lineJoin = "round";
  g.lineCap = "round";
  g.k = k;
  g.w = w;
  g.h = h;
  return g;
}
export const layer = (g) => sheet(g.w, g.h, g.k);
export const stamp = (g, l, mode = "source-over", alpha = 1) => {
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = mode;
  g.globalAlpha = alpha;
  g.drawImage(l.canvas, 0, 0);
  g.restore();
};
export const save = (g, f) => writeFileSync(f, g.canvas.toBuffer("image/png"));
/** Catmull-Rom through points [x, y, w?] */
export function through(P, n = 14) {
  const o = [],
    q = (i) => P[Math.max(0, Math.min(P.length - 1, i))];
  for (let i = 0; i < P.length - 1; i++)
    for (let j = 0; j < n; j++) {
      const t = j / n,
        [a, b, c, d] = [q(i - 1), q(i), q(i + 1), q(i + 2)],
        r = [];
      for (let k = 0; k < P[0].length; k++)
        r.push(
          0.5 *
            (2 * b[k] +
              (c[k] - a[k]) * t +
              (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t +
              (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3),
        );
      o.push(r);
    }
  o.push(P[P.length - 1].slice());
  return o;
}
const normals = (Q) =>
  Q.map((p, i) => {
    const a = Q[Math.max(0, i - 1)],
      b = Q[Math.min(Q.length - 1, i + 1)],
      dx = b[0] - a[0],
      dy = b[1] - a[1],
      l = Math.hypot(dx, dy) || 1;
    return [-dy / l, dx / l];
  });
/** A band around a curve. prof(t) gives half the width; a and b (-1..1) choose which part of it. */
export function band(P, prof, a = -1, b = 1, n = 14) {
  const Q = through(P, n),
    N = normals(Q),
    p = new Path2D(),
    m = Q.length - 1,
    at = (i, s) => {
      const w = prof(i / m) * (typeof s === "function" ? s(i / m) : s);
      return [Q[i][0] + N[i][0] * w, Q[i][1] + N[i][1] * w];
    };
  Q.forEach((_, i) => {
    const [x, y] = at(i, a);
    i ? p.lineTo(x, y) : p.moveTo(x, y);
  });
  for (let i = m; i >= 0; i--) p.lineTo(...at(i, b));
  p.closePath();
  return p;
}
export const taper =
  (w, s = 0.25, e = 0.75) =>
  (t) =>
    w * Math.min(1, s ? (t / s) ** 0.6 : 1, e < 1 ? ((1 - t) / (1 - e)) ** 0.7 : 1);
/** One stroke of a pen that presses in the middle. */
export function line(g, P, w = 4, col = "#17112b", s = 0.3, e = 0.6) {
  g.fillStyle = col;
  g.fill(band(P, taper(w / 2, s, e)));
}
export const lockProf =
  (w, root = 0.55, belly = 0.38) =>
  (t) =>
    t < belly
      ? w * (root + (1 - root) * Math.sin(((t / belly) * Math.PI) / 2))
      : w * Math.cos((((t - belly) / (1 - belly)) * Math.PI) / 2) ** 0.85;
/** A lock of hair: P is its spine. */
export function lock(g, P, w, c, o = {}) {
  const pr = lockProf(w, o.root ?? 0.55, o.belly ?? 0.38),
    full = band(P, pr);
  g.save();
  g.strokeStyle = c.line;
  g.lineWidth = o.lw ?? 7;
  g.stroke(full);
  g.fillStyle = c.base;
  g.fill(full);
  g.clip(full);
  const sh = o.shade ?? 0.25,
    flip = o.flip ? -1 : 1;
  g.fillStyle = c.dark;
  g.fill(flip > 0 ? band(P, pr, 1 - 2 * sh * 1.0, 1.4) : band(P, pr, -1.4, -1 + 2 * sh));
  if (c.lite && o.lite !== 0) {
    const Q = through(P, 14),
      m = Q.length - 1,
      i0 = Math.round(m * (o.la ?? 0.22)),
      i1 = Math.round(m * (o.lb ?? 0.5)),
      seg = Q.slice(i0, i1 + 1);
    if (seg.length > 3) {
      g.fillStyle = c.lite;
      g.fill(
        band(
          [seg[0], seg[Math.floor(seg.length / 2)], seg[seg.length - 1]],
          (t) => w * 0.2 * Math.sin(Math.PI * t),
          flip > 0 ? -2.6 : 0.6,
          flip > 0 ? -0.6 : 2.6,
        ),
      );
    }
  }
  g.restore();
}
export const path = (d) => new Path2D(d);
/** Fills a shape, draws on it with fn while clipped to it, and outlines it. */
export function shape(g, d, fill, { ink = "#17112b", lw = 7, fn } = {}) {
  const p = typeof d === "string" ? path(d) : d;
  g.save();
  if (lw) {
    g.strokeStyle = ink;
    g.lineWidth = lw * 2;
    g.stroke(p);
  }
  g.fillStyle = fill;
  g.fill(p);
  if (fn) {
    g.save();
    g.clip(p);
    fn(g, p);
    g.restore();
  }
  g.restore();
  return p;
}
/** Light that catches one edge of everything drawn on the layer. */
export function rim(l, dx, dy, col, alpha = 1, inside = 0) {
  const a = layer(l),
    b = layer(l);
  stamp(a, l); // a = shape minus the shape moved
  a.save();
  a.globalCompositeOperation = "destination-out";
  a.setTransform(1, 0, 0, 1, dx * l.k, dy * l.k);
  a.drawImage(l.canvas, 0, 0);
  a.restore();
  a.save();
  a.globalCompositeOperation = "source-in";
  a.fillStyle = col;
  a.fillRect(0, 0, l.w, l.h);
  a.restore();
  l.save();
  l.setTransform(1, 0, 0, 1, 0, 0);
  l.globalCompositeOperation = "source-atop";
  l.globalAlpha = alpha;
  l.drawImage(a.canvas, 0, 0);
  l.restore();
}
export function lin(g, x0, y0, x1, y1, ...s) {
  const q = g.createLinearGradient(x0, y0, x1, y1);
  for (const [t, c] of s) q.addColorStop(t, c);
  return q;
}
export function rad(g, x, y, r, ...s) {
  const q = g.createRadialGradient(x, y, 0, x, y, r);
  for (const [t, c] of s) q.addColorStop(t, c);
  return q;
}
export function glow(g, fn, blur, alpha = 1, mode = "lighter") {
  const l = layer(g);
  fn(l);
  g.save();
  g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = mode;
  g.globalAlpha = alpha;
  g.filter = `blur(${blur * g.k}px)`;
  g.drawImage(l.canvas, 0, 0);
  g.restore();
  fn(g);
}
/** Many locks as one head of hair: one outline around all of them, shadows and a few inner lines on top. */
export const spikeProf =
  (w, root = 0.7, belly = 0.3) =>
  (t) =>
    t < belly
      ? w * (root + (1 - root) * Math.sin(((t / belly) * Math.PI) / 2))
      : w * (1 - ((t - belly) / (1 - belly)) ** 1.25) ** 1.15;
export function hair(g, L, c, o = {}) {
  const lw = o.lw ?? 7,
    shapes = L.map(([P, w, f = {}]) => ({
      P,
      w,
      f,
      pr: spikeProf(w, f.root, f.belly),
      full: band(P, spikeProf(w, f.root, f.belly)),
    })),
    h = layer(g);
  h.setTransform(g.getTransform());
  g.strokeStyle = c.line;
  g.lineWidth = lw * 2;
  g.lineJoin = "miter";
  g.miterLimit = 3;
  for (const s of shapes) g.stroke(s.full);
  g.lineJoin = "round";
  shapes.forEach((s) => {
    h.fillStyle = s.f.base ?? c.base;
    h.fill(s.full);
    h.save();
    h.clip(s.full);
    const d = s.f.flip ? -1 : 1,
      k = s.f.shade ?? 0.42,
      dark = s.f.dark ?? c.dark;
    const sh = (t) => s.pr(t);
    h.fillStyle = dark;
    const Q = through(s.P, 14),
      m = Q.length - 1,
      a = Math.round(m * (s.f.from ?? 0.25));
    h.fill(
      band(
        Q.slice(a),
        (t) => s.pr(a / m + t * (1 - a / m)) * 1.02,
        d > 0 ? (t) => 1.05 - 2 * k * Math.min(1, t * 2.4) : -1.3,
        d > 0 ? 1.3 : (t) => -1.05 + 2 * k * Math.min(1, t * 2.4),
        1,
      ),
    );
    h.restore();
  });
  if (c.halo) {
    h.save();
    h.globalCompositeOperation = "source-atop";
    h.fillStyle = c.lite;
    h.fill(c.halo);
    h.restore();
  }
  shapes.forEach((s) => {
    if (s.f.inner === 0) return;
    const d = s.f.flip ? 1 : -1,
      Q = through(s.P, 14),
      m = Q.length - 1,
      a = Math.round(m * (s.f.ia ?? 0.35)),
      e = Q.slice(a).map((p, i, A) => {
        const n = A[Math.min(A.length - 1, i + 1)],
          q = A[Math.max(0, i - 1)],
          dx = n[0] - q[0],
          dy = n[1] - q[1],
          l = Math.hypot(dx, dy) || 1,
          w = s.pr((a + i) / m) * d;
        return [p[0] - (dy / l) * w, p[1] + (dx / l) * w];
      });
    h.fillStyle = c.line;
    h.fill(band(e, taper((s.f.iw ?? 5) / 2, 0.5, 0.95), -1, 1, 1));
  });
  stamp(g, h);
}
