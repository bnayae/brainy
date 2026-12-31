// node page.mjs WEB OUT WIDTH HEIGHT touch|mouse   The page itself, its own html and files, in a stand-in for the browser: it has to load, say what it should, move every way and stop at walls.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import create from "gl";
import { JSDOM, VirtualConsole } from "jsdom";

const [web, out, w_, h_, kind] = process.argv.slice(2),
  W = +w_,
  H = +h_,
  touch = kind === "touch",
  errors = [];
mkdirSync(out, { recursive: true });
let gl, next;
let now = 1000;
const talk = new VirtualConsole();
talk.on("jsdomError", (e) => errors.push(String(e.stack || e).slice(0, 400)));
for (const k of ["error", "warn"])
  talk.on(k, (...a) =>
    errors.push(
      `${k}: ${a
        .map((q) => q?.stack || q)
        .join(" ")
        .slice(0, 400)}`,
    ),
  );
const dom = new JSDOM(readFileSync(`${web}/index.html`, "utf8"), {
  url: `file://${web}/index.html`,
  runScripts: "dangerously",
  resources: "usable",
  virtualConsole: talk,
  beforeParse(w) {
    for (const k of Object.getOwnPropertyNames(globalThis))
      if (/^(ArrayBuffer|DataView|Blob|TextDecoder|\w+Array)$/.test(k)) w[k] = globalThis[k];
    Object.assign(w, {
      CANVAS: createCanvas,
      innerWidth: W,
      innerHeight: H,
      devicePixelRatio: touch ? 3 : 1,
      matchMedia: (q) => ({ matches: q.includes("coarse") && touch }),
      requestAnimationFrame: (f) => {
        next = f;
      },
      createImageBitmap: async (blob, o) => {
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
      },
    });
    Object.defineProperty(w.performance, "now", { value: () => now });
    w.Element.prototype.setPointerCapture = () => {};
    w.HTMLCanvasElement.prototype.getContext = (t) => {
      gl ??= create(W * 2, H * 2, { preserveDrawingBuffer: true, createWebGL2Context: true });
      return t === "webgl2" ? gl : null;
    };
  },
});
const { window } = dom,
  $ = (i) => window.document.getElementById(i),
  t0 = Date.now();
while (!next && !errors.length && Date.now() - t0 < 90000) await new Promise((r) => setTimeout(r, 50));
const stick = $("stick"),
  say = (n, ok, more = "") => {
    console.log(ok ? "ok  " : "FAIL", n, more);
    if (!ok) process.exitCode = 1;
  };
say("loads", !!next && !$("wait"), $("wait")?.textContent || "");
if (!next) {
  console.log(errors.join("\n"));
  process.exit(1);
}
say("tip", !$("tip").classList.contains("gone"), $("tip").textContent);
say("stick shows only on touch", stick.hidden === !touch);
const box = { left: 18, top: H - 26 - 128, width: 128, height: 128 };
stick.getBoundingClientRect = () => box;
const cx = box.left + 64,
  cy = box.top + 64;
const send = (el, type, id, x, y) => {
  const e = new window.Event(type, { bubbles: true });
  Object.assign(e, { pointerId: id, pointerType: touch ? "touch" : "mouse", clientX: x, clientY: y });
  el.dispatchEvent(e);
};
const key = (type, code) => window.dispatchEvent(new window.KeyboardEvent(type, { code }));
// long walks are drawn small, because only where she stands matters; every picture kept is full size
const small = (on) => {
  window.innerWidth = on ? W / 10 : W;
  window.innerHeight = on ? H / 10 : H;
  window.dispatchEvent(new window.Event("resize"));
};
const run = (n) => {
  for (let i = 0; i < n; i++) {
    now += 1000 / 30;
    const f = next;
    next = null;
    f(now);
  }
};
const save = (n) => {
  small(false);
  run(1);
  const c = $("view"),
    w = c.width,
    h = c.height,
    px = new Uint8Array(w * h * 4);
  gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const o = createCanvas(w, h),
    x = o.getContext("2d"),
    d = x.createImageData(w, h);
  for (let y = 0; y < h; y++) d.data.set(px.subarray((h - 1 - y) * w * 4, (h - y) * w * 4), y * w * 4);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  x.putImageData(d, 0, 0);
  writeFileSync(`${out}/${n}.jpg`, o.toBuffer("image/jpeg", 92));
  small(true);
};
run(40);
save("start");
const at = () => window.INFO.at;
let pace = 0; // how far she walks in one of the short walks below
const WAY = [
  ["forward", 0, -1, "ArrowUp"],
  ["back", 0, 1, "ArrowDown"],
  ["right", 1, 0, "ArrowRight"],
  ["left", -1, 0, "ArrowLeft"],
];
for (const [name, x, y, code] of WAY) {
  const a = at();
  if (touch) {
    send(stick, "pointerdown", 1, cx, cy);
    send(stick, "pointermove", 1, cx + x * 50, cy + y * 50);
  } else key("keydown", code);
  run(62);
  if (touch) send(stick, "pointerup", 1, cx, cy);
  else key("keyup", code);
  run(32);
  const b = at(),
    d = (b[0] - a[0]) * x + (b[1] - a[1]) * y;
  pace = Math.max(pace, d);
  say(name, d > 3 || (name !== "forward" && Math.hypot(b[0] - a[0], b[1] - a[1]) > 3), `${d.toFixed(1)} m`);
  if (name === "forward") say("tip goes away", !touch || $("tip").classList.contains("gone"));
}
save("walked");
const y0 = window.INFO.yaw;
send($("view"), "pointerdown", 2, W * 0.6, H * 0.4);
send($("view"), "pointermove", 2, W * 0.6 + 120, H * 0.4);
send($("view"), "pointerup", 2, W * 0.6 + 120, H * 0.4);
run(40);
say("looks around", Math.abs(window.INFO.yaw - y0) > 0.4);
const [r0, r1, r2, r3] = window.INFO.room,
  R = [r0 + 0.33, r1 - 0.33, r2 + 0.33, r3 - 0.33]; // half a step from the house fronts
// a long run at every wall
for (const [name, x, y, code] of WAY) {
  if (touch) {
    send(stick, "pointerdown", 1, cx + x * 50, cy + y * 50);
  } else key("keydown", code);
  let last = [1e3, 1e3];
  for (let i = 0; i < 9; i++) {
    run(90);
    const p = at();
    if (Math.hypot(p[0] - last[0], p[1] - last[1]) < 0.02) break;
    last = p;
  }
  const [px, pz] = at(),
    free = (pace * 60) / 32;
  save(`wall-${name}`);
  run(60);
  const [qx, qz] = at();
  say(
    `stops at the ${name} wall`,
    // inside, and either standing or sliding along a house front or the bank of a canal, which is slower than walking free
    qx >= R[0] &&
      qx <= R[1] &&
      qz >= R[2] &&
      qz <= R[3] &&
      (Math.hypot(qx - px, qz - pz) < 0.05 ||
        Math.min(qx - R[0], R[1] - qx, qz - R[2], R[3] - qz) < 0.05 ||
        (Math.min(Math.abs(qx - px), Math.abs(qz - pz)) < 0.02 && Math.hypot(qx - px, qz - pz) < 0.9 * free)),
    `${qx.toFixed(1)}, ${qz.toFixed(1)}`,
  );
  if (touch) send(stick, "pointerup", 1, cx, cy);
  else key("keyup", code);
  run(10);
}
// a full turn with a finger, back against the last wall: she stays in the picture and nothing jumps
{
  let went = 0,
    was = window.INFO.yaw;
  for (let i = 0; i < 16; i++) {
    send($("view"), "pointerdown", 3, W * 0.4, H * 0.4);
    for (let k = 1; k <= 8; k++) {
      send($("view"), "pointermove", 3, W * 0.4 + k * 14, H * 0.4);
      run(3);
    }
    send($("view"), "pointerup", 3, W * 0.4 + 112, H * 0.4);
    run(8);
    went = Math.max(went, Math.abs(window.INFO.yaw - was));
    if (i % 3 === 0) save(`turn-${i / 3}`);
  }
  say("a finger turns the camera all the way round", went > 5.5, `${went.toFixed(1)} rad`);
  say(
    "the camera is never close to her for long",
    window.INFO.longest < 0.75,
    `${window.INFO.longest.toFixed(2)} s`,
  );
}
say("speed shows", /\d+ תמונות בשנייה/.test($("fps").textContent), $("fps").textContent);
say("no errors", !errors.length, errors.slice(0, 3).join("\n"));
console.log(JSON.stringify(window.INFO));
process.exit();
