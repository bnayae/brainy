// node test.mjs WEB OUT [frames]   Runs the page's own play.js with a stand-in for the browser: loads its files, walks, looks around, and keeps the pictures.

import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { runInThisContext } from "node:vm";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import create from "gl";

const [web, out, frames = "0", kind = "phone"] = process.argv.slice(2),
  phone = kind === "phone",
  W = phone ? 780 : 1280,
  H = phone ? 360 : 720;
mkdirSync(out, { recursive: true });
const make = (id) => ({
    id,
    on: {},
    style: {},
    textContent: "",
    classList: { add() {}, remove() {} },
    remove() {
      this.gone = true;
    },
    addEventListener(t, f) {
      this.on[t] = f;
    },
    getBoundingClientRect: () => ({ left: 18, top: H - 150, width: 124, height: 124 }),
    setPointerCapture() {},
  }),
  E = {};
let gl;
const view = Object.assign(make("view"), {
  width: W,
  height: H,
  getContext(t) {
    gl ??= create(W * 2, H * 2, { preserveDrawingBuffer: true, createWebGL2Context: true });
    return t === "webgl2" ? gl : null;
  },
});
E.view = view;
Object.assign(globalThis, {
  innerWidth: W,
  innerHeight: H,
  devicePixelRatio: 2,
  matchMedia: () => ({ matches: phone }),
  addEventListener() {},
  document: { getElementById: (i) => (E[i] ??= make(i)), createElementNS: () => make("x") },
  self: globalThis,
});
globalThis.createImageBitmap = async (blob, o) => {
  const i = await loadImage(Buffer.from(await blob.arrayBuffer())),
    c = createCanvas(i.width, i.height),
    x = c.getContext("2d");
  if (o.imageOrientation === "flipY") {
    x.translate(0, i.height);
    x.scale(1, -1);
  }
  x.drawImage(i, 0, 0);
  return {
    width: i.width,
    height: i.height,
    data: new Uint8Array(x.getImageData(0, 0, i.width, i.height).data.buffer),
  };
};
let next,
  now = performance.now();
globalThis.requestAnimationFrame = (f) => {
  next = f;
};
const real = performance.now.bind(performance);
performance.now = () => now;
console.error = (...a) => {
  process.stdout.write(
    `ERROR ${a
      .map((q) => q?.stack || q)
      .join(" ")
      .slice(0, 900)}\n`,
  );
};
for (const f of ["base", phone ? "small" : "large", "play"])
  runInThisContext(readFileSync(`${web}/${f}.js`, "utf8"));
const t0 = real();
while (!next && real() - t0 < 60000 && !E.wait?.textContent) await new Promise((r) => setTimeout(r, 30));
if (!next) {
  console.log("did not start:", E.wait?.textContent);
  process.exit(1);
}
const save = (n) => {
  const w = view.width,
    h = view.height,
    px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const c = createCanvas(w, h),
    x = c.getContext("2d"),
    d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  x.putImageData(d, 0, 0);
  writeFileSync(`${out}/${String(n).padStart(4, "0")}.jpg`, c.toBuffer("image/jpeg", 93));
};
const tick = () => {
    now += 1000 / 30;
    const f = next;
    next = null;
    f(now);
  },
  to = (id) => (id === 1 ? E.stick : view).on,
  down = (id, x, y) => to(id).pointerdown({ pointerId: id, clientX: x, clientY: y }),
  move = (id, x, y) => to(id).pointermove({ pointerId: id, clientX: x, clientY: y }),
  up = (id) => to(id).pointerup({ pointerId: id });
const N = +frames;
let k = 0;
const run = (n, each = () => {}) => {
  for (let i = 0; i < n; i++) {
    each(i / n, i);
    tick();
    if (N ? 1 : i === n - 1) save(k);
    k++;
  }
};
const ease = (t) => t * t * (3 - 2 * t);
const X = 80,
  Y = H - 88; // the middle of the stick
run(40);
down(1, X, Y);
run(70, (t) => move(1, X, Y - 52 * Math.min(1, t * 3))); // forward, over the table
down(2, W * 0.7, 200);
run(75, (t) => {
  move(1, X + 20 * ease(t), Y - 50);
  move(2, W * 0.7 + 120 * ease(t), 200 - 30 * ease(t));
});
up(2);
down(3, W * 0.8, 200);
run(85, (t) => {
  move(1, X + 25 - 50 * ease(t), Y - 45);
  move(3, W * 0.8 - 300 * ease(t), 200 + 30 * ease(t));
});
up(3);
up(1);
down(4, W * 0.6, 200);
run(80, (t) => move(4, W * 0.6 + 190 * ease(t), 200 - 40 * ease(t)));
up(4);
run(30);
console.log(
  "ran",
  k,
  "frames,",
  JSON.stringify(globalThis.INFO),
  "left in DATA:",
  Object.keys(DATA).join(" ") || "nothing",
  "| wait gone:",
  !!E.wait.gone,
  "|",
  E.tip.textContent,
);
process.exit(0);
