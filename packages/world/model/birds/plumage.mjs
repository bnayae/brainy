// node plumage.mjs OUT.png : the plumage that every bird of the game wears, feather by feather (src/birds/plumage.ts says
// what its colours mean). It needs @napi-rs/canvas beside it. Then `python3 plumage.py OUT.png` makes the small file of the app.
import { writeFileSync } from "node:fs";
import { createCanvas } from "@napi-rs/canvas";

const WIDE = 1024;
const HIGH = 1024;
/** The same as in src/birds/plumage.ts. */
const PARTS = {
  above: [0, 320],
  below: [320, 640],
  body: [640, 840],
  quill: [840, 930],
  head: [934, 1024],
};
/** Always the same luck, so that it is the same bird each time. */
function luck(seed) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}
const grey = (k, a = 1) => {
  const v = Math.round(Math.min(1, Math.max(0, k)) * 255);
  return `rgba(${v},${v},${v},${a})`;
};
/** One small feather: its tip, how long and wide it is, and how far it leans. Round, or with a point (`sharp`). */
function feather({ light, which }, tip, long, wide, lean, id, next, sharp = 0, along = false) {
  const shape = (c) => {
    const w = wide / 2;
    c.beginPath();
    c.moveTo(-w * 0.8, -long);
    c.bezierCurveTo(-w * 1.05, -long * 0.5, -w * (1.05 - sharp * 0.4), -w * (0.7 + sharp), 0, 0);
    c.bezierCurveTo(w * (1.05 - sharp * 0.4), -w * (0.7 + sharp), w * 1.05, -long * 0.5, w * 0.8, -long);
    c.closePath();
  };
  for (const c of [light, which]) {
    c.save();
    c.translate(tip[0], tip[1]);
    c.rotate((along ? -Math.PI / 2 : 0) + lean);
  }
  which.fillStyle = `rgb(0,${Math.round(id[0] * 255)},${Math.round(id[1] * 255)})`;
  shape(which);
  which.fill();
  which.strokeStyle = which.fillStyle;
  which.lineWidth = 1;
  which.stroke();

  const c = light;
  const own = 0.47 + (next() - 0.5) * 0.14;
  // Dark where the one before it lies over it, and light towards its tip.
  const g = c.createLinearGradient(0, -long, 0, 0);
  g.addColorStop(0, grey(own - 0.26));
  g.addColorStop(0.5, grey(own - 0.04));
  g.addColorStop(0.86, grey(own + 0.13));
  g.addColorStop(1, grey(own + 0.04));
  shape(c);
  c.fillStyle = g;
  c.fill();
  c.save();
  shape(c);
  c.clip();
  // The strokes of a brush on both sides of its shaft.
  const many = Math.max(4, Math.round(long / 5));
  for (let i = 0; i < many; i++) {
    const y = -long * (0.05 + (0.85 * (i + next())) / many);
    const side = i % 2 ? 1 : -1;
    c.strokeStyle = grey(next() < 0.5 ? own - 0.2 : own + 0.28, 0.35 + next() * 0.3);
    c.lineWidth = 0.7 + next() * 1.1;
    c.beginPath();
    c.moveTo(0, y - wide * 0.3);
    c.quadraticCurveTo(side * wide * 0.25, y - wide * 0.1, side * wide * 0.55, y + wide * 0.18);
    c.stroke();
  }
  c.strokeStyle = grey(own + 0.3, 0.6);
  c.lineWidth = 1.1;
  c.beginPath();
  c.moveTo(0, -long);
  c.lineTo(0, -wide * 0.16);
  c.stroke();
  c.restore();
  shape(c);
  c.strokeStyle = grey(0.04, 0.85);
  c.lineWidth = Math.min(2.4, 0.8 + wide * 0.03);
  c.stroke();
  for (const q of [light, which]) q.restore();
}
/** Rows of feathers, from the last one to the first, since each lies over the one behind it. */
function rows(p, [from, to], ends, next) {
  const high = to - from;
  for (const c of [p.light, p.which]) {
    c.save();
    c.beginPath();
    c.rect(0, from, WIDE, high);
    c.clip();
  }
  // Nothing shows through between them, but at the last row.
  p.light.fillStyle = grey(0.12);
  p.light.fillRect(0, from, WIDE, high * ends[ends.length - 2]);
  for (let r = ends.length - 1; r >= 0; r--) {
    const end = ends[r];
    const before = r ? ends[r - 1] : 0;
    const room = (end - before) * high;
    const wide = Math.max(15, Math.min(64, room * 0.72));
    const many = Math.ceil(WIDE / (wide * 0.78));
    for (let i = -1; i <= many; i++) {
      const x = ((i + (r % 2) * 0.5 + 0.3) * WIDE) / many + (next() - 0.5) * wide * 0.16;
      const y = from + (end + (next() - 0.5) * 0.02) * high;
      const u = Math.min(1, Math.max(0, x / WIDE));
      feather(p, [x, y], room + wide * 0.9, wide, -0.12 + (next() - 0.5) * 0.1, [u, end], next);
    }
  }
  for (const c of [p.light, p.which]) c.restore();
}
/** The body: soft black down that lies back from the neck, in fine strokes like hair, and nowhere the edge of a feather. */
function body(p, [from, to], next) {
  const high = to - from;
  const c = p.light;
  c.save();
  c.beginPath();
  c.rect(0, from, WIDE, high);
  c.clip();
  c.fillStyle = grey(0.4);
  c.fillRect(0, from, WIDE, high);
  // First large soft patches, so that it isn't the same everywhere, and then hair over hair, from thick to thin.
  for (let i = 0; i < 90; i++) {
    const x = next() * WIDE;
    const y = from + next() * high;
    const r = 30 + next() * 60;
    for (const q of [-high, 0, high]) {
      const g = c.createRadialGradient(x, y + q, 0, x, y + q, r);
      const tone = next() < 0.5 ? 0.25 : 0.6;
      g.addColorStop(0, grey(tone, 0.3));
      g.addColorStop(1, grey(tone, 0));
      c.fillStyle = g;
      c.fillRect(x - r, y + q - r, r * 2, r * 2);
    }
  }
  for (const [many, long, wide, much] of [
    [1500, 90, 5, 0.22],
    [3200, 64, 2.6, 0.34],
    [5200, 46, 1.3, 0.5],
  ])
    for (let i = 0; i < many; i++) {
      const x = next() * (WIDE + 80);
      const y = from + next() * high;
      const l = long * (0.5 + next() * 0.8);
      const aside = (next() - 0.5) * 0.34;
      const luckily = next();
      const tone = luckily < 0.52 ? 0.12 : luckily < 0.86 ? 0.52 : 0.84;
      for (const q of [-high, 0, high]) {
        if (y + q < from - 40 || y + q > to + 40) continue;
        // It begins at the neck side and ends in a point.
        c.fillStyle = grey(tone, much * (0.5 + next() * 0.5));
        c.beginPath();
        c.moveTo(x, y + q - wide / 2);
        c.quadraticCurveTo(x - l * 0.5, y + q + aside * l * 0.3, x - l, y + q + aside * l);
        c.quadraticCurveTo(x - l * 0.5, y + q + aside * l * 0.3 + wide, x, y + q + wide / 2);
        c.fill();
      }
    }
  c.restore();
}
/** One of the long feathers of a wing or the tail: from its base on the left to its tip, and its shaft in the middle. */
function quill({ light: c }, [from, to], next) {
  const high = to - from;
  const mid = from + high * 0.4;
  c.save();
  c.beginPath();
  c.rect(0, from, WIDE, high);
  c.clip();
  const g = c.createLinearGradient(0, from, 0, to);
  g.addColorStop(0, grey(0.3));
  g.addColorStop(0.16, grey(0.48));
  g.addColorStop(0.39, grey(0.36));
  g.addColorStop(0.42, grey(0.6));
  g.addColorStop(0.75, grey(0.5));
  g.addColorStop(1, grey(0.26));
  c.fillStyle = g;
  c.fillRect(0, from, WIDE, high);
  for (let i = 0; i < 520; i++) {
    const x = next() * WIDE;
    const up = next() < 0.45;
    const long = (up ? 0.38 : 0.6) * high * (0.5 + next() * 0.6);
    c.strokeStyle = grey(next() < 0.5 ? 0.22 : 0.74, 0.1 + next() * 0.22);
    c.lineWidth = 1 + next() * 3;
    c.beginPath();
    c.moveTo(x, mid);
    c.quadraticCurveTo(
      x + long * 0.9,
      mid + (up ? -0.35 : 0.35) * long,
      x + long * 1.9,
      mid + (up ? -1 : 1) * long,
    );
    c.stroke();
  }
  // Here and there the vane is open, as in a feather that has flown for a while.
  for (let i = 0; i < 7; i++) {
    const x = WIDE * (0.25 + next() * 0.7);
    const up = next() < 0.4;
    c.strokeStyle = grey(0.05, 0.6);
    c.lineWidth = 2.5;
    c.beginPath();
    c.moveTo(x, mid + (up ? -0.18 : 0.25) * high);
    c.lineTo(x + high * 0.8, up ? from : to);
    c.stroke();
  }
  const base = c.createLinearGradient(0, 0, WIDE, 0);
  base.addColorStop(0, grey(0.02, 0.72));
  base.addColorStop(0.3, grey(0.1, 0.25));
  base.addColorStop(0.6, grey(0.1, 0));
  base.addColorStop(1, grey(0.05, 0.3));
  c.fillStyle = base;
  c.fillRect(0, from, WIDE, high);
  c.strokeStyle = grey(0.86, 0.8);
  c.lineWidth = 4;
  c.beginPath();
  c.moveTo(0, mid);
  c.lineTo(WIDE * 0.97, mid + 2);
  c.stroke();
  c.strokeStyle = grey(0.06, 0.6);
  c.lineWidth = 2.5;
  c.beginPath();
  c.moveTo(0, mid + 4);
  c.lineTo(WIDE * 0.97, mid + 5);
  c.stroke();
  c.restore();
}
/** The skin of a bare head: folds round the neck, and finer ones on the cheek. */
function skin({ light: c }, [from, to], next) {
  const high = to - from;
  c.save();
  c.beginPath();
  c.rect(0, from, WIDE, high);
  c.clip();
  c.fillStyle = grey(0.5);
  c.fillRect(0, from, WIDE, high);
  for (let i = 0; i < 46; i++) {
    const x = (i / 46) * WIDE * 0.96;
    const at = x / WIDE;
    const deep = at < 0.45 ? 0.7 : 0.3;
    for (const [aside, tone] of [
      [0, 0.16],
      [5, 0.78],
    ]) {
      c.strokeStyle = grey(tone, deep * (0.5 + next() * 0.5));
      c.lineWidth = at < 0.45 ? 4 : 2.2;
      c.beginPath();
      c.moveTo(x + aside, from - 4);
      const wave = (next() - 0.5) * 30;
      c.bezierCurveTo(
        x + aside + wave,
        from + high * 0.35,
        x + aside - wave,
        from + high * 0.7,
        x + aside,
        to + 4,
      );
      c.stroke();
    }
  }
  for (let i = 0; i < 160; i++) {
    c.fillStyle = grey(next() < 0.5 ? 0.3 : 0.7, 0.14);
    c.beginPath();
    c.ellipse(next() * WIDE, from + next() * high, 8 + next() * 22, 3 + next() * 7, next(), 0, 7);
    c.fill();
  }
  c.restore();
}

const pen = () => createCanvas(WIDE, HIGH).getContext("2d");
const p = { light: pen(), which: pen() };
const next = luck(48271);
rows(p, PARTS.above, [0.1, 0.2, 0.31, 0.44, 0.62, 0.93], next);
rows(p, PARTS.below, [0.12, 0.25, 0.4, 0.6, 0.93], next);
body(p, PARTS.body, next);
quill(p, PARTS.quill, next);
skin(p, PARTS.head, next);
const a = p.light.getImageData(0, 0, WIDE, HIGH);
const b = p.which.getImageData(0, 0, WIDE, HIGH).data;
for (let i = 0; i < a.data.length; i += 4) {
  a.data[i + 1] = b[i + 1];
  a.data[i + 2] = b[i + 2];
}
const all = createCanvas(WIDE, HIGH);
all.getContext("2d").putImageData(a, 0, 0);
writeFileSync(process.argv[2], all.toBuffer("image/png"));
