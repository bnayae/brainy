// The world in both themes at once, split down the middle: the cover of the page.
import { writeFileSync } from "node:fs";
import { createCanvas, loadImage } from "@napi-rs/canvas";

const size = { w: 1280, h: 560, dpr: 1.5 };
const c = createCanvas(size.w * size.dpr, size.h * size.dpr);
const x = c.getContext("2d");
const { width: W, height: H } = c;
const picture = (n) => loadImage(new URL(`../city/pictures/${n}.webp`, import.meta.url).pathname);
const high = (1440 * H) / W;
x.drawImage(await picture("login-wide-ink"), 0, 900 * 0.12, 1440, high, 0, 0, W, H);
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
x.drawImage(await picture("login-wide"), 0, 900 * 0.12, 1440, high, 0, 0, W, H);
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
