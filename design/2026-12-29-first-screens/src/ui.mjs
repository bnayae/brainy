// What lies over the 3D picture. One layout for both themes; the theme only decides how each part looks.
import { createCanvas } from "@napi-rs/canvas";
import { body, fraction, title } from "./type.mjs";

const CITY = {
  text: "#ffffff",
  soft: "#c9cfdd",
  panel: "rgba(12,13,21,0.88)",
  edge: "rgba(255,255,255,0.20)",
  plain: "#2a2f40",
  accent: "#ffe11f",
  onAccent: "#0d0e16",
};
const SKETCH = {
  text: "#111111",
  soft: "#3a3a3a",
  panel: "#ffffff",
  edge: "#111111",
  plain: "#ffffff",
  accent: "#111111",
  onAccent: "#ffffff",
};

export class UI {
  constructor(image, w, h, dpr, sketch) {
    this.c = createCanvas(Math.round(w * dpr), Math.round(h * dpr));
    this.x = this.c.getContext("2d");
    this.x.scale(dpr, dpr);
    Object.assign(this, { w, h, dpr, sketch, t: sketch ? SKETCH : CITY, touches: [], texts: [], tags: [] });
    if (image) this.x.drawImage(image, 0, 0, w, h);
  }
  /** The city writes its titles in a heavy, straight letter; the sketch in a round one. */
  title(px, w) {
    return this.sketch ? title(px, w) : body(px, 700);
  }
  /** The city's shape: two cut corners, and the other two almost square. */
  chip(x, y, w, h, cut) {
    const c = this.x;
    const q = Math.min(cut, h * 0.32, w * 0.3);
    c.beginPath();
    c.moveTo(x + q, y);
    c.lineTo(x + w - 5, y);
    c.quadraticCurveTo(x + w, y, x + w, y + 5);
    c.lineTo(x + w, y + h - q);
    c.lineTo(x + w - q, y + h);
    c.lineTo(x + 5, y + h);
    c.quadraticCurveTo(x, y + h, x, y + h - 5);
    c.lineTo(x, y + q);
    c.closePath();
  }
  /** Text. Hebrew runs right to left from `x`; sums and codes are given `ltr`. */
  text(str, x, y, { size = 17, weight = 400, color, align = "right", ltr = false, head = false, max } = {}) {
    const c = this.x;
    let s = size;
    c.direction = ltr ? "ltr" : "rtl";
    c.textAlign = align;
    c.textBaseline = "alphabetic";
    c.fillStyle = color ?? this.t.text;
    const font = head ? (px, w) => this.title(px, w) : body;
    c.font = font(s, weight);
    while (max && c.measureText(str).width > max && s > 16) c.font = font(--s, weight);
    const wide = c.measureText(str).width;
    c.fillText(str, x, y);
    const left = align === "right" ? x - wide : align === "center" ? x - wide / 2 : x;
    this.texts.push({ str, x: left, y: y - s, w: wide, h: s * 1.2, size: s, max });
    return wide;
  }
  width(str, size, weight = 400, head = false) {
    this.x.font = head ? this.title(size, weight) : body(size, weight);
    return this.x.measureText(str).width;
  }
  /** Breaks a sentence into lines. Returns the y below the last one. */
  lines(str, x, y, wide, { size = 17, gap = 1.35, ...o } = {}) {
    let line = "";
    let at = y;
    for (const word of str.split(" ")) {
      const next = line ? `${line} ${word}` : word;
      if (this.width(next, size, o.weight, o.head) > wide && line) {
        this.text(line, x, at, { size, ...o });
        at += size * gap;
        line = word;
      } else line = next;
    }
    this.text(line, x, at, { size, ...o });
    return at + size * gap;
  }
  path(x, y, w, h, r, wob = 0, seed = 1) {
    const c = this.x;
    const q = Math.min(r, w / 2, h / 2);
    if (!wob) {
      c.beginPath();
      c.roundRect(x, y, w, h, q);
      return;
    }
    const pts = [];
    const arc = (cx, cy, a) => {
      for (let i = 0; i <= 5; i++) {
        const t = a + (i / 5) * (Math.PI / 2);
        pts.push([cx + Math.cos(t) * q, cy + Math.sin(t) * q]);
      }
    };
    const side = (x1, y1, x2, y2) => {
      const n = Math.max(2, Math.round(Math.hypot(x2 - x1, y2 - y1) / 34));
      for (let i = 1; i < n; i++) pts.push([x1 + ((x2 - x1) * i) / n, y1 + ((y2 - y1) * i) / n]);
    };
    arc(x + w - q, y + h - q, 0);
    side(x + w - q, y + h, x + q, y + h);
    arc(x + q, y + h - q, Math.PI / 2);
    side(x, y + h - q, x, y + q);
    arc(x + q, y + q, Math.PI);
    side(x + q, y, x + w - q, y);
    arc(x + w - q, y + q, Math.PI * 1.5);
    side(x + w, y + q, x + w, y + h - q);
    const k = (i, z) => Math.sin(i * 12.9898 + z * 78.233 + seed * 3.7) * wob;
    const p = pts.map(([a, b], i) => [a + k(i, 1), b + k(i, 2)]);
    c.beginPath();
    c.moveTo((p[0][0] + p.at(-1)[0]) / 2, (p[0][1] + p.at(-1)[1]) / 2);
    for (let i = 0; i < p.length; i++) {
      const n = p[(i + 1) % p.length];
      c.quadraticCurveTo(p[i][0], p[i][1], (p[i][0] + n[0]) / 2, (p[i][1] + n[1]) / 2);
    }
    c.closePath();
  }
  /** Any surface. kind: panel, plain, main, right, wrong, picked, soon. */
  surface(x, y, w, h, kind = "panel", r = 16) {
    const c = this.x;
    const { t } = this;
    c.save();
    if (this.sketch) {
      const seed = Math.round(x + y * 3 + w);
      if (kind === "main") {
        this.path(x, y, w, h, r, 0.9, seed);
        c.fillStyle = t.accent;
        c.fill();
        this.path(x - 1.5, y - 1.5, w + 3, h + 3, r, 1.3, seed + 5);
        c.lineWidth = 1;
        c.stroke();
        c.restore();
        return;
      }
      if (kind === "panel" || kind === "plain" || kind === "right" || kind === "picked") {
        // A shadow made of pencil strokes
        this.path(x + 4, y + 5, w, h, r);
        c.save();
        c.clip();
        c.fillStyle = "#fff";
        c.fillRect(x, y, w + 9, h + 9);
        c.strokeStyle = "#222";
        c.lineWidth = 1.1;
        c.beginPath();
        for (let i = -h; i < w + h; i += 4.5) {
          c.moveTo(x + i, y + h + 8);
          c.lineTo(x + i + h + 8, y);
        }
        c.stroke();
        c.restore();
      }
      this.path(x, y, w, h, r, 0.9, seed);
      c.fillStyle = "#fff";
      c.fill();
      c.strokeStyle = "#111";
      if (kind === "wrong" || kind === "soon") c.setLineDash(kind === "soon" ? [3, 5] : [9, 6]);
      c.lineWidth = kind === "right" ? 4 : kind === "picked" ? (h > 28 ? 3.4 : 2.6) : 2;
      c.stroke();
      if (kind !== "wrong" && kind !== "soon") {
        this.path(x + 1, y - 0.6, w - 1, h + 1, r, 1.5, seed + 9);
        c.lineWidth = 0.8;
        c.stroke();
      }
      if (kind === "picked" && h > 28) {
        this.path(x + 5, y + 5, w - 10, h - 10, Math.max(4, r - 5), 0.7, seed + 2);
        c.lineWidth = 1.3;
        c.stroke();
      }
    } else {
      const look = {
        panel: [t.panel, t.edge, 1.2],
        plain: [t.plain, "rgba(255,255,255,0.34)", 1.3],
        right: ["#0c7a4d", "#7dffc0", 3],
        wrong: ["#8c2f3f", "#ffc4cc", 2],
        picked: ["#3d2a86", t.accent, 3.2],
        soon: ["rgba(12,13,21,0.66)", "rgba(255,255,255,0.5)", 1.3],
        light: ["#ffffff", "#c9cfdd", 1],
      }[kind];
      const cut = Math.min(18, 6 + h * 0.12);
      if (kind === "main") {
        this.chip(x + 3, y + 4, w, h, cut);
        c.fillStyle = "#ff3d8b";
        c.fill();
        this.chip(x, y, w, h, cut);
        c.fillStyle = t.accent;
        c.fill();
        c.clip();
        c.fillStyle = "rgba(255,255,255,0.45)";
        c.beginPath();
        c.moveTo(x + w * 0.05, y + h);
        c.lineTo(x + w * 0.05 + h * 0.5, y);
        c.lineTo(x + w * 0.05 + h * 0.85, y);
        c.lineTo(x + w * 0.05 + h * 0.35, y + h);
        c.closePath();
        c.fill();
        c.restore();
        return;
      }
      this.chip(x, y, w, h, cut);
      c.fillStyle = look[0];
      c.fill();
      if (kind === "soon") c.setLineDash([5, 5]);
      c.strokeStyle = look[1];
      c.lineWidth = look[2];
      c.stroke();
    }
    c.restore();
  }
  /** Something to press. Remembers its size, so the check can measure it. */
  button(label, x, y, w, h, { kind = "plain", icon, sub, size = 19, r = 16, align = "center" } = {}) {
    this.surface(x, y, w, h, kind, r);
    if (kind !== "soon") this.touches.push({ label: label || icon, x, y, w, h });
    const color = kind === "main" ? this.t.onAccent : this.t.text;
    const mid = y + h / 2;
    const iw = icon ? 30 : 0;
    if (label) {
      const s = size;
      const tw = this.width(label, s, 600, true);
      const right = align === "center" ? x + w / 2 + (tw + iw) / 2 : x + w - 14;
      const base = sub ? mid - 2 : mid + s * 0.35;
      this.text(label, right - iw, base, { size: s, weight: 600, head: true, color, max: w - iw - 16 });
      if (icon) this.icon(icon, right - 12, sub && align !== "center" ? mid : base - s * 0.33, 11, color);
      if (sub)
        this.text(sub, align === "center" ? x + w / 2 : right - iw, mid + 18, {
          size: 16,
          color: kind === "main" ? color : this.t.soft,
          align: align === "center" ? "center" : "right",
          max: w - iw - 20,
        });
    } else if (icon) this.icon(icon, x + w / 2, mid, Math.min(w, h) * 0.25, color);
  }
  icon(name, cx, cy, r, color) {
    const c = this.x;
    c.save();
    c.translate(cx, cy);
    c.scale(r / 10, r / 10);
    c.strokeStyle = c.fillStyle = color ?? this.t.text;
    c.lineWidth = 2.4;
    c.lineCap = c.lineJoin = "round";
    const draw = (pts, close, fill) => {
      c.beginPath();
      for (const [i, [a, b]] of pts.entries()) i ? c.lineTo(a, b) : c.moveTo(a, b);
      if (close) c.closePath();
      fill ? c.fill() : c.stroke();
    };
    const ring = (x, y, q, fill) => {
      c.beginPath();
      c.arc(x, y, q, 0, 7);
      fill ? c.fill() : c.stroke();
    };
    const I = {
      back: () => {
        draw([
          [-9, 0],
          [9, 0],
        ]);
        draw([
          [2, -7],
          [9, 0],
          [2, 7],
        ]);
      },
      sound: () => {
        draw(
          [
            [-9, -3.5],
            [-4.5, -3.5],
            [1, -8.5],
            [1, 8.5],
            [-4.5, 3.5],
            [-9, 3.5],
          ],
          true,
          true,
        );
        c.beginPath();
        c.arc(1.5, 0, 5, -0.9, 0.9);
        c.stroke();
        c.beginPath();
        c.arc(1.5, 0, 8.8, -0.9, 0.9);
        c.stroke();
      },
      list: () => {
        for (const y of [-6.5, 0, 6.5]) {
          draw([
            [-9, y],
            [4, y],
          ]);
          ring(8.4, y, 1.6, true);
        }
      },
      map: () => {
        draw(
          [
            [-9, -6],
            [-3, -8.5],
            [3, -6],
            [9, -8.5],
            [9, 6],
            [3, 8.5],
            [-3, 6],
            [-9, 8.5],
          ],
          true,
        );
        draw([
          [-3, -8],
          [-3, 6],
        ]);
        draw([
          [3, -6],
          [3, 8],
        ]);
      },
      person: () => {
        ring(0, -4.6, 4.2);
        c.beginPath();
        c.arc(0, 10, 8, Math.PI * 1.08, Math.PI * 1.92);
        c.stroke();
      },
      search: () => {
        ring(-1.6, -1.6, 6.4);
        draw([
          [3.4, 3.4],
          [9, 9],
        ]);
      },
      mic: () => {
        c.beginPath();
        c.roundRect(-3.4, -9.5, 6.8, 12, 3.4);
        c.stroke();
        c.beginPath();
        c.arc(0, -0.6, 6.8, 0.15, Math.PI - 0.15);
        c.stroke();
        draw([
          [0, 6.4],
          [0, 9.6],
        ]);
      },
      wing: () => {
        draw(
          [
            [0, -7],
            [10, 3],
            [3, 1.5],
            [0, 4],
            [-3, 1.5],
            [-10, 3],
          ],
          true,
          true,
        );
        draw([
          [-2.5, 4],
          [0, 9],
          [2.5, 4],
        ]);
      },
      jump: () => {
        c.beginPath();
        c.arc(-1, 5, 7.6, Math.PI, Math.PI * 1.9);
        c.stroke();
        draw([
          [1.8, 0.8],
          [6.6, 4.4],
          [9.4, -1.2],
        ]);
        draw([
          [-10, 9.4],
          [10, 9.4],
        ]);
      },
      learn: () => {
        draw(
          [
            [0, -5],
            [-9, -8],
            [-9, 6],
            [0, 9],
            [9, 6],
            [9, -8],
          ],
          true,
        );
        draw([
          [0, -5],
          [0, 9],
        ]);
      },
      practice: () => {
        draw(
          [
            [-7, 8],
            [-8, 9],
            [-5.5, 3],
            [5, -8],
            [9, -4],
            [-2, 7],
          ],
          true,
        );
      },
      test: () => {
        draw([
          [-6, 9],
          [-6, -9],
        ]);
        draw(
          [
            [-6, -8.6],
            [8.5, -4.4],
            [-6, 0.6],
          ],
          true,
          true,
        );
      },
      friends: () => {
        ring(-4.6, -4, 3.4);
        ring(4.6, -4, 3.4);
        c.beginPath();
        c.arc(-4.6, 8.6, 6.2, Math.PI * 1.08, Math.PI * 1.92);
        c.stroke();
        c.beginPath();
        c.arc(4.6, 8.6, 6.2, Math.PI * 1.08, Math.PI * 1.92);
        c.stroke();
      },
      check: () =>
        draw([
          [-8, 0.5],
          [-2.5, 6.5],
          [8.5, -6.5],
        ]),
      almost: () => {
        c.beginPath();
        c.arc(0, 0, 7.4, -0.4, Math.PI * 1.35);
        c.stroke();
        draw([
          [-6.8, -8.4],
          [-3, -7],
          [-4.6, -3],
        ]);
      },
      hint: () => {
        ring(0, -2, 6.4);
        draw([
          [-2.6, 6.6],
          [2.6, 6.6],
        ]);
        draw([
          [-1.6, 9.6],
          [1.6, 9.6],
        ]);
      },
      hand: () => {
        ring(0, 0, 8);
        ring(0, 0, 3, true);
      },
      star: () => {
        const p = [];
        for (let i = 0; i < 10; i++) {
          const a = -Math.PI / 2 + (i * Math.PI) / 5;
          p.push([Math.cos(a) * (i % 2 ? 4.2 : 9.6), Math.sin(a) * (i % 2 ? 4.2 : 9.6)]);
        }
        draw(p, true, true);
      },
      ball: () => {
        ring(3, -3, 5);
        draw([
          [-9, 8],
          [-6, 5.4],
        ]);
        draw([
          [-9, 2],
          [-5.4, 0.6],
        ]);
      },
      brush: () => {
        draw(
          [
            [-8.6, 8.6],
            [-7.4, 3.4],
            [-3.6, 1.2],
            [-0.6, 4.2],
            [-3, 7.8],
          ],
          true,
          true,
        );
        draw([
          [-0.6, 1.2],
          [8.6, -8.6],
        ]);
      },
      dot: () => ring(0, 0, 3.4, true),
    };
    I[name]();
    c.restore();
  }
  /** The frame every screen has: back in the top right corner with the name beside it, sound on the left. */
  frame(name, { list = false, me = false, step, back = "חזרה" } = {}) {
    const s = this.w > 900 ? 52 : 48;
    const m = this.w > 900 ? 20 : 12;
    const bw = 104;
    this.button(back, this.w - m - bw, m, bw, s, { icon: "back", size: 18 });
    const size = this.w > 900 ? 24 : 20;
    const nw = this.width(name, size, 600, true) + 28;
    this.surface(this.w - m - bw - 8 - nw, m, nw, s, "panel");
    this.text(name, this.w - m - bw - 22, m + s / 2 + size * 0.35, { size, weight: 600, head: true });
    let x = m;
    const small = (icon) => {
      this.button("", x, m, s, s, { icon });
      x += s + 8;
    };
    small("sound");
    if (list) small("list");
    if (me && this.w < 500) this.button("", m, m + s + 10, s, s, { icon: "person" });
    else if (me) small("person");
    if (step) {
      const right = this.w - m - bw - 8 - nw - 14;
      const pw = Math.min(right - x - 6, 260);
      this.progress(right - pw, m + s / 2 - 8, pw, ...step);
    }
    return m + s;
  }
  progress(x, y, w, done, all) {
    const g = 5;
    const k = (w - g * (all - 1)) / all;
    for (let i = 0; i < all; i++) {
      const px = x + w - (i + 1) * k - i * g;
      const c = this.x;
      this.path(px, y, k, 16, 8, this.sketch ? 0.5 : 0, i);
      c.fillStyle =
        i < done ? (this.sketch ? "#111" : this.t.accent) : this.sketch ? "#fff" : "rgba(14,34,60,.75)";
      c.fill();
      c.strokeStyle = this.sketch ? "#111" : "rgba(255,255,255,.75)";
      c.lineWidth = this.sketch ? 1.8 : 1.2;
      c.stroke();
    }
  }
  stick(cx, cy, r) {
    const c = this.x;
    c.save();
    c.beginPath();
    c.arc(cx, cy, r, 0, 7);
    c.fillStyle = this.sketch ? "rgba(255,255,255,.86)" : "rgba(14,34,60,.42)";
    c.fill();
    c.strokeStyle = this.sketch ? "#111" : "rgba(235,248,255,.7)";
    c.lineWidth = 2.2;
    c.stroke();
    for (let i = 0; i < 4; i++) {
      c.save();
      c.translate(cx, cy);
      c.rotate((i * Math.PI) / 2);
      c.beginPath();
      c.moveTo(-6, -r + 15);
      c.lineTo(0, -r + 9);
      c.lineTo(6, -r + 15);
      c.stroke();
      c.restore();
    }
    c.beginPath();
    c.arc(cx + 5, cy - 10, r * 0.42, 0, 7);
    c.fillStyle = this.sketch ? "#fff" : "rgba(190,232,255,.9)";
    c.fill();
    c.stroke();
    if (this.sketch) {
      c.beginPath();
      c.arc(cx + 6, cy - 9, r * 0.36, 0.2, 2.2);
      c.stroke();
    }
    c.restore();
    this.touches.push({ label: "stick", x: cx - r, y: cy - r, w: r * 2, h: r * 2 });
  }
  /** A name above a place in the world, with a small stem pointing down at it. */
  tag(name, x, y, { kind = "panel", size = 17, sub, icon, dx = 0, below = false, stem = true } = {}) {
    const iw = icon ? 24 : 0;
    const w = Math.max(this.width(name, size, 600, true) + iw, sub ? this.width(sub, 16) : 0) + 24;
    const h = sub ? 52 : 34;
    const px = Math.max(6, Math.min(this.w - w - 6, x + dx - w / 2));
    const c = this.x;
    const top = below ? y : y - h - 10;
    this.tags.push({ label: name, x: px, y: top, w, h });
    c.beginPath();
    c.moveTo(x - 7, top + h - 2);
    c.lineTo(x, y);
    c.lineTo(x + 7, top + h - 2);
    c.closePath();
    c.fillStyle = this.sketch ? "#111" : kind === "picked" ? this.t.accent : this.t.panel;
    if (kind !== "soon" && stem) c.fill();
    this.surface(px, top, w, h, kind, 12);
    this.text(name, px + w - 12 - iw, top + (sub ? 21 : 23), { size, weight: 600, head: true });
    if (icon) this.icon(icon, px + w - 21, top + 17, 8);
    if (sub) this.text(sub, px + w - 12, top + 42, { size: 16, color: this.t.soft });
  }
  frac(top, bottom, cx, cy, size, color) {
    fraction(this.x, top, bottom, cx, cy, size, color ?? this.t.text, (px, w) => this.title(px, w));
  }
  sign(str, cx, cy, size, color) {
    this.text(str, cx, cy + size * 0.34, {
      size,
      weight: 600,
      head: true,
      align: "center",
      ltr: true,
      color,
    });
  }
}
