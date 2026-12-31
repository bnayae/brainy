// node shot.mjs DATA OUT NAME...  Pictures of a painted area, drawn by the same three.js code as the page, without a browser.

import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, GlobalFonts, loadImage } from "@napi-rs/canvas";
import create from "gl";
import * as T from "three";
import { start } from "./start.js";

globalThis.CANVAS = createCanvas;

const [dir, out, ...names] = process.argv.slice(2);
if (process.env.FONT) GlobalFonts.registerFromPath(process.env.FONT, "RubikV");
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
const { shots } = JSON.parse(readFileSync(`${dir}/area.json`));
for (const n of names) {
  const s = shots[n] ?? { size: (process.env.SIZE ?? "360x780").split("x").map(Number), phone: true },
    [w, h] = s.size,
    k = 2,
    gl = create(w * k, h * k, { preserveDrawingBuffer: true, createWebGL2Context: true });
  const canvas = { width: w * k, height: h * k, style: {}, addEventListener() {}, removeEventListener() {} };
  const r = new T.WebGLRenderer({ canvas, context: gl });
  r.setSize(w * k, h * k, false);
  const world = await start(r, { phone: s.phone });
  world.world.time.value = +(process.env.AT ?? 0); // how things in the wind stand at another moment
  const info = world.shot(n, w * k, h * k, +(process.env.NEAR ?? 0));
  console.log(n, JSON.stringify(info));
  const px = new Uint8Array(w * k * h * k * 4);
  gl.readPixels(0, 0, w * k, h * k, gl.RGBA, gl.UNSIGNED_BYTE, px);
  const c = createCanvas(w * k, h * k),
    x = c.getContext("2d"),
    d = x.createImageData(w * k, h * k);
  for (let y = 0; y < h * k; y++)
    d.data.set(px.subarray((h * k - 1 - y) * w * k * 4, (h * k - y) * w * k * 4), y * w * k * 4);
  for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
  x.putImageData(d, 0, 0);
  const q = createCanvas(w, h),
    z = q.getContext("2d");
  z.imageSmoothingQuality = "high";
  z.drawImage(c, 0, 0, w, h);
  writeFileSync(`${out}/${n}.png`, q.toBuffer("image/png"));
}
process.exit(0);
