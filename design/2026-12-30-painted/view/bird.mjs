// node bird.mjs DATA OUT  A painted area seen from high up, for the map of the app: OUT.png, and where the camera was: OUT.json.
// UP is how many degrees up it looks from. The picture is cut to what one can walk in, with a little around it: MORE="left,right,top,bottom" metres.

import { readFileSync, writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import create from "gl";
import * as T from "three";
import { start } from "./start.js";

const [dir, out] = process.argv.slice(2);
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
const up = +(process.env.UP ?? 50),
  more = (process.env.MORE ?? "2,2,11,.4").split(",").map(Number),
  LONG = +(process.env.LONG ?? 1300),
  k = 2;
const list = JSON.parse(readFileSync(`${dir}/area.json`)),
  [x0, x1, z0, z1] = list.walk.room;
const cam = new T.PerspectiveCamera(20, 1, 1, 900);
{
  const [x, z] = [(x0 + x1) / 2, (z0 + z1) / 2],
    far = 150 + (z1 - z0),
    a = (up * Math.PI) / 180;
  cam.position.set(x, far * Math.sin(a), z + far * Math.cos(a));
  cam.lookAt(x, 0, z);
  cam.updateMatrixWorld(true);
}
// The houses on our side are cut off, or their roofs would hide what is behind them.
{
  const v = new T.Vector3((x0 + x1) / 2, 0, z1).applyMatrix4(cam.matrixWorldInverse);
  cam.near = -v.z - +(process.env.CUT ?? 1.8);
  cam.updateProjectionMatrix();
}
// only the part of the picture where the place is
let [l, r_, t, b] = [9, -9, 9, -9];
for (const [x, z] of [
  [x0 - more[0], z0 - more[2]],
  [x1 + more[1], z0 - more[2]],
  [x0 - more[0], z1 + more[3]],
  [x1 + more[1], z1 + more[3]],
]) {
  const v = new T.Vector3(x, 0, z).project(cam);
  [l, r_, t, b] = [Math.min(l, v.x), Math.max(r_, v.x), Math.min(t, -v.y), Math.max(b, -v.y)];
}
const scale = LONG / Math.max(r_ - l, b - t),
  [w, h] = [Math.round((r_ - l) * scale), Math.round((b - t) * scale)];
cam.setViewOffset(2 * scale, 2 * scale, (l + 1) * scale, (t + 1) * scale, w, h);
const gl = create(w * k, h * k, { preserveDrawingBuffer: true, createWebGL2Context: true });
const canvas = { width: w * k, height: h * k, style: {}, addEventListener() {}, removeEventListener() {} };
const r = new T.WebGLRenderer({ canvas, context: gl });
r.setSize(w * k, h * k, false);
const { world, her, shadow } = await start(r, { phone: false });
her.root.visible = shadow.visible = false;
cam.updateMatrixWorld(true);
console.log(JSON.stringify(world.draw(r, cam, w * k, h * k)));
const px = new Uint8Array(w * k * h * k * 4);
gl.readPixels(0, 0, w * k, h * k, gl.RGBA, gl.UNSIGNED_BYTE, px);
const c = createCanvas(w * k, h * k),
  q = c.getContext("2d"),
  d = q.createImageData(w * k, h * k);
for (let y = 0; y < h * k; y++)
  d.data.set(px.subarray((h * k - 1 - y) * w * k * 4, (h * k - y) * w * k * 4), y * w * k * 4);
for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255;
q.putImageData(d, 0, 0);
const small = createCanvas(w, h),
  s = small.getContext("2d");
s.imageSmoothingQuality = "high";
s.drawImage(c, 0, 0, w, h);
writeFileSync(`${out}.png`, small.toBuffer("image/png"));
const m = new T.Matrix4().multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse);
writeFileSync(`${out}.json`, JSON.stringify([w, h, ...m.elements.map((v) => Math.round(v * 1e5) / 1e5)]));
process.exit(0);
