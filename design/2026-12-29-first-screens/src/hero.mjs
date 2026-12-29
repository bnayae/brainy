// The world in both themes at once, split down the middle: the cover of the page.
import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";
import { shoot } from "./engine.mjs";
import { scenes } from "./scenes.mjs";

const { s } = scenes.world();
const size = { w: 1280, h: 560, dpr: 1.5 };
const view = { from: [0.6, 6.4, 12.5], to: [3.4, 4.3, -14], fov: 38 };
const c = createCanvas(size.w * size.dpr, size.h * size.dpr);
const x = c.getContext("2d");
const { width: W, height: H } = c;
x.drawImage(shoot(s, view, { ...size, sketch: true }).image, 0, 0);
const edge = [
  [W * 0.655, 0],
  [W * 0.585, H],
];
x.save();
x.beginPath();
x.moveTo(0, 0);
x.lineTo(...edge[0]);
x.lineTo(...edge[1]);
x.lineTo(0, H);
x.clip();
const city = await loadImage(new URL("../city/pictures/world-wide.webp", import.meta.url).pathname);
const high = (city.width * H) / W;
x.drawImage(city, 0, city.height * 0.24, city.width, high, 0, 0, W, H);
x.restore();
x.strokeStyle = "#ffffff";
x.lineWidth = 10;
x.beginPath();
x.moveTo(...edge[0]);
x.lineTo(...edge[1]);
x.stroke();
writeFileSync(
  new URL("../stills/0-both-themes.webp", import.meta.url).pathname,
  c.toBuffer("image/webp", 88),
);
