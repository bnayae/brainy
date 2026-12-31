// node film.mjs DATA OUT.mp4 PLAN PART OF   A short film of a painted area: she walks through it and the camera follows, all by the code of the page, without a browser.
// PLAN: WIDTHxHEIGHT;seconds;x,z,yaw;then steps "seconds:x,z,yaw,pitch,speed" (from that second she goes there, and the camera turns so). PART of OF: which frames are drawn here.

import { spawn } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import create from "gl";
import * as T from "three";
import { start } from "./start.js";
import { eyeAt, follow, height, stand } from "./walk.js";

globalThis.CANVAS = createCanvas;
const [dir, out, plan, part = "0", of = "1"] = process.argv.slice(2);
if (process.env.FONT) GlobalFonts.registerFromPath(process.env.FONT, "RubikV");
for (const q of ["hebrew", "latin"]) GlobalFonts.registerFromPath(`${dir}/rubik-${q}.woff2`, `Rubik ${q}`);
globalThis.PICTURE = async (name) => {
  const i = await loadImage(`${dir}/${name}`),
    c = createCanvas(i.width, i.height),
    x = c.getContext("2d");
  x.drawImage(i, 0, 0);
  const t = new T.DataTexture(
    new Uint8Array(x.getImageData(0, 0, i.width, i.height).data.buffer),
    i.width,
    i.height,
  );
  t.userData = { top: true };
  return t;
};
globalThis.BYTES = async (name) => new Uint8Array(readFileSync(`${dir}/${name}`));

const [size, long, from, ...steps] = plan.split(";"),
  [w, h] = size.split("x").map(Number),
  k = 2,
  W = w * k,
  H = h * k,
  FPS = 30,
  rad = Math.PI / 180,
  // "tapT:Z": at second T somebody touches element number Z on the wall. Z of 0 lets it go
  TAPS = steps.filter((s) => s.startsWith("tap")).map((s) => s.slice(3).split(":").map(Number)),
  S = steps
    .filter((s) => !s.startsWith("tap"))
    .map((s) => {
      const [t, r] = s.split(":"),
        [x, z, yaw, pitch, speed] = r.split(",").map(Number);
      return { t: +t, x, z, yaw: yaw * rad, pitch, speed };
    });
const gl = create(W, H, { preserveDrawingBuffer: true, createWebGL2Context: true }),
  r = new T.WebGLRenderer({
    canvas: { width: W, height: H, style: {}, addEventListener() {}, removeEventListener() {} },
    context: gl,
  });
r.setSize(W, H, false);
const { world, walk, her, life, cam, place, shadow } = await start(r, { phone: true });
let [x, z, yaw] = from.split(",").map(Number);
yaw *= rad;
const at = new T.Vector3(x, 0, z),
  eye = { back: 5.2, aside: 0, goal: 0 },
  wrap = (a) => Math.atan2(Math.sin(a), Math.cos(a));
let pitch = 0.02,
  turn = yaw + Math.PI,
  speed = 0,
  lift = height(walk, x, z),
  turning = 0;
cam.aspect = w / h;
cam.fov = cam.aspect < 1 ? 66 : 50;
cam.updateProjectionMatrix();
for (let i = 0; i < 90; i++) life.update(1 / 60, 0, 0, {});
const N = Math.round(+long * FPS),
  A = Math.floor((N * part) / of),
  B = Math.floor((N * (+part + 1)) / of),
  stills = (process.env.STILLS ?? "")
    .split(",")
    .filter(Boolean)
    .map((s) => Math.round(+s * FPS));
const film = stills.length
  ? null
  : spawn(
      "ffmpeg",
      [
        "-y",
        "-loglevel",
        "error",
        "-f",
        "rawvideo",
        "-pix_fmt",
        "rgba",
        "-s",
        `${W}x${H}`,
        "-r",
        `${FPS}`,
        "-i",
        "-",
        "-vf",
        "vflip",
        "-c:v",
        "libx264",
        "-crf",
        "18",
        "-preset",
        "veryfast",
        "-pix_fmt",
        "yuv420p",
        out,
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
// the words of the page: no frame, a soft shadow, at the top of the picture
const spoken = (say) => {
  const c = createCanvas(W, Math.round(200 * k)),
    g = c.getContext("2d");
  g.scale(k, k);
  g.textAlign = "center";
  g.direction = "rtl";
  g.font = "600 19px 'Rubik hebrew', 'Rubik latin'";
  const wrap = (wide) => {
    const L = [];
    for (const q of say.text.split(" ")) {
      const l = L.at(-1);
      if (l && g.measureText(`${l} ${q}`).width < wide) L[L.length - 1] = `${l} ${q}`;
      else L.push(q);
    }
    return L;
  };
  // lines of about the same length, as the page breaks them
  let wide = Math.min(w - 44, 460);
  const many = wrap(wide).length;
  while (wide > 90 && wrap(wide - 6).length === many) wide -= 6;
  const lines = wrap(wide);
  const d = g.createLinearGradient(0, 0, 0, 200);
  d.addColorStop(0, "rgba(8,12,22,.86)");
  d.addColorStop(0.62, "rgba(8,12,22,.72)");
  d.addColorStop(1, "rgba(8,12,22,0)");
  g.fillStyle = d;
  g.fillRect(0, 0, w, 200);
  g.shadowColor = "rgba(8,12,22,.8)";
  g.shadowBlur = 8 * k;
  g.fillStyle = "#fff";
  const [sym, ...name] = say.name.split(" ");
  g.font = "600 25px 'Rubik hebrew', 'Rubik latin'";
  g.fillText(`${name.join(" ")}, ${sym}`, w / 2, h > w ? 78 : 40);
  g.font = "600 19px 'Rubik hebrew', 'Rubik latin'";
  lines.forEach((l, i) => {
    g.fillText(l, w / 2, (h > w ? 108 : 68) + i * 25);
  });
  return g.getImageData(0, 0, c.width, c.height);
};
let say = null,
  shown = 0;
const dt = 1 / FPS,
  px = new Uint8Array(W * H * 4),
  t0 = Date.now();
let drawn = 0;
for (let n = 0; n < (stills.length ? Math.max(...stills) + 1 : B); n++) {
  const t = n * dt,
    s = S.filter((q) => q.t <= t).at(-1);
  let rate = 0,
    want = 0;
  if (s) {
    const dx = s.x - at.x,
      dz = s.z - at.z,
      d = Math.hypot(dx, dz);
    want = d > 0.12 ? Math.min(s.speed, d * 2.4) : 0;
    if (d > 0.25) {
      rate = Math.min(7, Math.max(-7, wrap(Math.atan2(dx, dz) - turn) * 6));
      turn += rate * dt;
    }
    // the finger that looks around: it starts and ends softly
    const o = wrap(s.yaw - yaw) * 1.5;
    turning += (o - turning) * (1 - Math.exp(-dt * 4));
    yaw += turning * dt;
    if (!say?.on) pitch += (s.pitch - pitch) * (1 - Math.exp(-dt * 1.4));
  }
  if (say?.on) pitch = Math.max(-0.55, pitch - world.wall.rise(cam) * dt * 2.2);
  speed += (want - speed) * (1 - Math.exp(-dt * 7));
  if (speed > 0.05) {
    at.x += Math.sin(turn) * speed * dt;
    at.z += Math.cos(turn) * speed * dt;
    [at.x, at.z] = stand(walk, at.x, at.z);
  }
  lift += (height(walk, at.x, at.z) - lift) * (1 - Math.exp(-dt * 14));
  at.y = lift;
  place(at.x, at.z, turn, lift);
  world.time.value += dt;
  life.update(dt, speed, rate, {});
  her.helpers();
  her.root.updateMatrixWorld(true);
  follow(walk, eye, at.x, lift, at.z, yaw, pitch, 5.2 * (cam.aspect < 1 ? 1.15 : 0.92), dt);
  const see = yaw + eye.aside;
  cam.position.set(...eyeAt(walk, at.x, lift, at.z, see, pitch, eye.back));
  cam.lookAt(at.x - Math.sin(see) * 2, lift + 2.1 - Math.sin(pitch) * 1.6, at.z - Math.cos(see) * 2);
  for (const [q, e] of TAPS)
    if (Math.round(q * FPS) === n) {
      const got = world.wall.choose(e || null);
      if (got) say = spoken(got);
      say && (say.on = !!got);
    }
  shown += ((say?.on ? 1 : 0) - shown) * (1 - Math.exp(-dt * 7));
  world.live(dt, at, cam, w, h, k);
  if (stills.length ? !stills.includes(n) : n < A) continue;
  world.draw(r, cam, W, H, [shadow, her.root]);
  gl.readPixels(0, 0, W, H, gl.RGBA, gl.UNSIGNED_BYTE, px);
  if (say && shown > 0.01) {
    const top = 0;
    for (let y = 0; y < say.height; y++)
      for (let q = 0; q < W; q++) {
        const i = (y * W + q) * 4,
          j = ((H - 1 - y - top) * W + q) * 4,
          a = (say.data[i + 3] / 255) * shown;
        if (a > 0) for (let m = 0; m < 3; m++) px[j + m] = px[j + m] * (1 - a) + say.data[i + m] * a;
      }
  }
  drawn++;
  if (film) {
    if (!film.stdin.write(Buffer.from(px))) await new Promise((q) => film.stdin.once("drain", q));
  } else {
    const c = createCanvas(W, H),
      g = c.getContext("2d"),
      d = g.createImageData(W, H);
    for (let y = 0; y < H; y++) d.data.set(px.subarray((H - 1 - y) * W * 4, (H - y) * W * 4), y * W * 4);
    for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
    g.putImageData(d, 0, 0);
    const q = createCanvas(w, h),
      b = q.getContext("2d");
    b.imageSmoothingQuality = "high";
    b.drawImage(c, 0, 0, w, h);
    writeFileSync(`${out}-${String(n).padStart(4, "0")}.png`, q.toBuffer("image/png"));
  }
}
console.log(
  "part",
  part,
  "frames",
  drawn,
  "seconds each",
  ((Date.now() - t0) / 1000 / drawn).toFixed(2),
  "at",
  at.x.toFixed(2),
  at.z.toFixed(2),
);
if (film) {
  film.stdin.end();
  await new Promise((q) => film.on("close", q));
}
process.exit(0);
